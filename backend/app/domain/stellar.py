import logging
from decimal import Decimal
from time import time

import httpx
from stellar_sdk import Account, Asset, Keypair, Network, TransactionBuilder, TransactionEnvelope

from app.core.errors import AppError
from app.domain.projects import ASSET

HORIZON = "https://horizon-testnet.stellar.org"
FRIENDBOT = "https://friendbot.stellar.org/"
NETWORK = Network.TESTNET_NETWORK_PASSPHRASE
logger = logging.getLogger(__name__)


def decimal(amount):
    return str((Decimal(amount) / 100).quantize(Decimal("0.01")))


class Stellar:
    def __init__(self):
        self.http = httpx.Client(timeout=14, headers={"Accept": "application/json"})

    def get(self, path, missing=False):
        reply = self.http.get(f"{HORIZON}{path}")
        if missing and reply.status_code == 404:
            return None
        reply.raise_for_status()
        return reply.json()

    def submit(self, xdr):
        reply = self.http.post(f"{HORIZON}/transactions", data={"tx": xdr})
        reply.raise_for_status()
        return reply.json()

    def account(self, address):
        return self.get(f"/accounts/{address}", missing=True)

    def builder(self, account):
        source = Account(account["account_id"], int(account["sequence"]))
        return TransactionBuilder(source, NETWORK, base_fee=1000).set_timeout(90)

    def dispatch(self, builder, keys):
        envelope = builder.build()
        for key in keys:
            envelope.sign(key)
        return self.submit(envelope.to_xdr())

    def bootstrap(self, keys):
        payer, issuer = [Keypair.from_secret(keys[name]) for name in ("payer", "issuer")]
        recipients = [Keypair.from_secret(seed) for seed in keys["recipients"]]
        account = self.account(payer.public_key)
        if account is None:
            self.http.get(FRIENDBOT, params={"addr": payer.public_key})
            account = self.account(payer.public_key)
            if account is None:
                raise AppError("faucet_unavailable", "The Stellar test faucet is busy. Try again shortly.", 503)
        asset = Asset(ASSET, issuer.public_key)
        accounts = {key.public_key: self.account(key.public_key) for key in [issuer, *recipients]}
        absent = [address for address, value in accounts.items() if value is None]
        if absent:
            builder = self.builder(account)
            for address in absent:
                builder.append_create_account_op(address, "5")
            self.dispatch(builder, [payer])
            account = self.account(payer.public_key)
        required = [key for key in recipients if self.balance(accounts[key.public_key], asset) is None]
        if self.balance(account, asset) is None:
            required.append(payer)
        if required:
            builder = self.builder(account)
            for key in required:
                builder.append_change_trust_op(asset, source=key.public_key)
            self.dispatch(builder, [payer, *[key for key in required if key != payer]])
            account = self.account(payer.public_key)
        return payer, issuer, account, asset

    def balance(self, account, asset):
        return next(
            (
                Decimal(row["balance"])
                for row in (account or {}).get("balances", [])
                if row.get("asset_code") == asset.code and row.get("asset_issuer") == asset.issuer
            ),
            None,
        )

    def prepare(self, project, row, keys):
        try:
            payer, issuer, account, asset = self.bootstrap(keys)
            shortfall = Decimal(decimal(sum(row.amounts))) - self.balance(account, asset)
            if shortfall > 0:
                issuer_account = self.account(issuer.public_key)
                funding = self.builder(issuer_account).append_payment_op(payer.public_key, asset, str(shortfall))
                self.dispatch(funding, [issuer])
            builder = self.builder(account).add_text_memo(f"SI-{row.id[:16]}-{row.version}")
            for member, amount in zip(project.members, row.amounts, strict=True):
                builder.append_payment_op(member["wallet"], asset, decimal(amount))
            tx: TransactionEnvelope = builder.build()
            tx.sign(payer)
            return {
                "hash": tx.hash_hex(),
                "envelope": tx.to_xdr(),
                "expires": int(tx.transaction.preconditions.time_bounds.max_time),
                "issuer": issuer.public_key,
            }
        except httpx.HTTPError as error:
            logger.warning("Stellar setup unavailable: %s", type(error).__name__)
            raise AppError(
                "stellar_unavailable", "Stellar testnet is unavailable. Try again in a moment.", 503
            ) from None

    def confirm(self, attempt):
        path = f"/transactions/{attempt['hash']}"
        try:
            existing = self.get(path, missing=True)
            if existing:
                return existing
            if time() > attempt["expires"]:
                ledger = self.get("/ledgers?order=desc&limit=1")["_embedded"]["records"][0]
                if httpx_time(ledger["closed_at"]) > attempt["expires"]:
                    return self.get(path, missing=True) or {"successful": False, "expired": True}
            else:
                try:
                    return self.submit(attempt["envelope"])
                except httpx.HTTPError:
                    existing = self.get(path, missing=True)
                    if existing:
                        return existing
        except httpx.HTTPError as error:
            logger.warning("Stellar confirmation unavailable: %s", type(error).__name__)
        raise AppError("payment_pending", "The payment is still reconciling. Check it again shortly.", 503)


def httpx_time(value):
    from datetime import datetime

    return datetime.fromisoformat(value).timestamp()
