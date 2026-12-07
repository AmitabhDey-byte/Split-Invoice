import logging
import threading
import time
from collections import OrderedDict

from upstash_ratelimit import FixedWindow, Ratelimit
from upstash_redis import Redis

from app.core.errors import AppError
from app.core.security import fingerprint

RULES = {
    "auth": (10, 60),
    "demo": (5, 3600),
    "read": (180, 60),
    "write": (35, 60),
    "pay": (16, 60),
    "help": (10, 60),
    "help_model": (120, 86400),
}


class Limits:
    def __init__(self, settings):
        self.windows = OrderedDict()
        self.lock = threading.Lock()
        self.limits = {}
        if settings.upstash_redis_rest_token:
            redis = Redis(
                url=settings.upstash_redis_rest_url,
                token=settings.upstash_redis_rest_token.get_secret_value(),
                rest_retries=0,
                allow_telemetry=False,
            )
            self.limits = {
                name: Ratelimit(
                    redis, FixedWindow(max_requests=count, window=seconds), prefix=f"splitinvoice:{name}"
                )
                for name, (count, seconds) in RULES.items()
            }

    def check(self, bucket, identity):
        key = fingerprint(identity)
        if self.limits:
            try:
                allowed = self.limits[bucket].limit(key).allowed
            except Exception as error:
                logging.getLogger(__name__).warning("Rate limit service unavailable: %s", type(error).__name__)
                raise AppError("temporarily_unavailable", "Try again in a moment.", 503) from None
        else:
            allowed = self.local(bucket, key)
        if not allowed:
            raise AppError("rate_limited", "Too many requests. Wait a moment and try again.", 429)

    def local(self, bucket, key):
        count, seconds = RULES[bucket]
        slot = (bucket, key, int(time.monotonic() // seconds))
        with self.lock:
            used = self.windows.get(slot, 0)
            if used >= count:
                return False
            self.windows[slot] = used + 1
            self.windows.move_to_end(slot)
            if len(self.windows) > 4096:
                self.windows.popitem(last=False)
            return True
