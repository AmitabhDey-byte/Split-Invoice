class AppError(Exception):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code = code
        self.status = status


def missing():
    return AppError("not_found", "This project or link is unavailable.", 404)
