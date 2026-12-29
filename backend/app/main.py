import re

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .routes import accounts, deposits, groups, members, months, reports, transactions

# There is no sign-in, so only this PC may ask, and only HomeTally's own pages may change data.
LOCAL_HOSTS = ["127.0.0.1", "localhost", "testserver"]
LOCAL_ORIGIN = re.compile(r"http://(127\.0\.0\.1|localhost)(:[0-9]+)?")
READ_METHODS = ("GET", "HEAD", "OPTIONS")

app = FastAPI(title="HomeTally", version="0.1")
app.add_middleware(TrustedHostMiddleware, allowed_hosts=LOCAL_HOSTS)

@app.middleware("http")
async def refuse_foreign_changes(request: Request, call_next):
    origin = request.headers.get("origin")  # scripts send none
    if (request.method not in READ_METHODS and origin is not None
            and not LOCAL_ORIGIN.fullmatch(origin)):
        return JSONResponse({"detail": "This request did not come from HomeTally."}, 403)
    return await call_next(request)

for module in (groups, members, accounts, transactions, deposits, reports, months):
    app.include_router(module.router)
