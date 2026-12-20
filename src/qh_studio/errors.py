class StudioError(Exception):
    def __init__(self, status, code, message):
        self.status = status
        self.code = code
        super().__init__(message)


def require(condition, status=403, code="forbidden", message="Access denied"):
    if not condition:
        raise StudioError(status, code, message)
