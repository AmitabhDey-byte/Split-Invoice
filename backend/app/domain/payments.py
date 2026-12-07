from app.core.errors import AppError, missing
from app.core.security import now
from app.data.tables import Milestone, Project
from app.domain.projects import check_revision, log, milestones, resolve_link, state
from app.domain.views import share_view


def settle(context, token, version):
    if not context.settings.demo_enabled:
        raise AppError("payments_disabled", "Testnet checkout is disabled in this environment.", 403)

    with context.db.session(write=True) as db:
        project, row, access = resolve_link(db, context.vault, token, lock=True)
        if access.member >= 0:
            raise AppError("checkout_required", "Open the client checkout link.", 403)
        check_revision(row, version)
        if row.receipt:
            return share_view(project, row, access, True)
        if state(row) == "review":
            raise AppError(
                "approval_required", "Every collaborator must approve this revision before checkout.", 409
            )
        if not row.pending:
            if any(other.id != row.id and other.pending for other in milestones(db, project)):
                raise AppError("payment_pending", "Check the other pending payment on this project first.", 409)
            row.pending = context.stellar.prepare(project, row, context.vault.unpack(project.wallet_keys))
        attempt = row.pending
        project_id, milestone_id = project.id, row.id

    confirmation = context.stellar.confirm(attempt)
    with context.db.session(write=True) as db:
        project = db.get(Project, project_id, with_for_update=True)
        row = db.get(Milestone, milestone_id)
        if not project or not row:
            raise missing()
        if row.receipt:
            return share_view(project, row, access, True)
        if not row.pending or row.pending["hash"] != attempt["hash"]:
            raise AppError("payment_changed", "Reload to check the current payment.", 409)
        row.pending = None
        if confirmation.get("successful"):
            row.receipt = {
                "hash": confirmation["hash"],
                "ledger": confirmation["ledger"],
                "at": confirmation.get("created_at") or now().isoformat(),
                "issuer": attempt.get("issuer"),
            }
            log(db, project, "paid", f"{row.title} settled on Stellar")
            return share_view(project, row, access, True)

    raise AppError("payment_failed", "The payment expired or was rejected. Retry checkout to submit again.", 409)
