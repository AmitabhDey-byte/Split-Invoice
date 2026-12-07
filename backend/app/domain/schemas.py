from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Amount = Annotated[Decimal, Field(gt=0, max_digits=8, decimal_places=2)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Credentials(Input):
    email: Annotated[EmailStr, Field(max_length=254)]
    password: Annotated[str, Field(min_length=12, max_length=128)]


class Registration(Credentials):
    name: Name


class Member(Input):
    name: Name
    role: Name


class MilestoneInput(Input):
    title: Name
    note: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    due: date
    amounts: Annotated[list[Amount], Field(min_length=2, max_length=8)]


class ProjectInput(Input):
    title: Name
    client: Name
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)]
    members: Annotated[list[Member], Field(min_length=2, max_length=8)]
    milestones: Annotated[list[MilestoneInput], Field(min_length=1, max_length=10)]

    @model_validator(mode="after")
    def match_members(self):
        if len({member.name.casefold() for member in self.members}) != len(self.members):
            raise ValueError("Use a distinct name for each collaborator.")
        if any(len(row.amounts) != len(self.members) for row in self.milestones):
            raise ValueError("Set an amount for each collaborator.")
        return self


class Revision(Input):
    version: Annotated[int, Field(strict=True, ge=1, le=1_000_000)]


class SplitInput(Revision):
    amounts: Annotated[list[Amount], Field(min_length=2, max_length=8)]
