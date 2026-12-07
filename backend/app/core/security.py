import hashlib
import hmac
import json
import secrets
from datetime import UTC, datetime

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from cryptography.fernet import Fernet

passwords = PasswordHasher(time_cost=3, memory_cost=32768, parallelism=2)
dummy_password = passwords.hash(secrets.token_urlsafe(32))


def now():
    return datetime.now(UTC)


def aware(value):
    return value if value.tzinfo else value.replace(tzinfo=UTC)


def fingerprint(value):
    return hashlib.sha256(value.encode()).hexdigest()


def check_password(encoded, supplied):
    try:
        return passwords.verify(encoded or dummy_password, supplied) and bool(encoded)
    except VerificationError:
        return False


class Secrets:
    def __init__(self, key):
        self.key = key
        self.encryption = Fernet(key)

    def pack(self, data):
        return self.encryption.encrypt(json.dumps(data).encode()).decode()

    def unpack(self, data):
        return json.loads(self.encryption.decrypt(data.encode()))

    def link(self, identifier):
        signature = hmac.new(self.key, f"share-v1:{identifier}".encode(), "sha256").hexdigest()
        return f"{identifier}.{signature}"

    def link_id(self, token):
        identifier, separator, signature = token.partition(".")
        if not separator or len(identifier) != 36 or len(signature) != 64:
            return None
        return identifier if hmac.compare_digest(self.link(identifier), token) else None
