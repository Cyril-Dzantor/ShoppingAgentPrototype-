from typing import Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    query: str
    includeAmazon: bool = False
    disambiguationPick: Optional[str] = None
    history: list[dict[str, str]] = Field(default_factory=list)


class AuthRequest(BaseModel):
    email: str
    password: str