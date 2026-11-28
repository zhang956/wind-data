from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

Component = Literal['blade', 'tower', 'nacelle']


class Input(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)


class TaskInput(Input):
    name: str = Field(min_length=2, max_length=100)
    turbine_ids: list[str] = Field(min_length=1, max_length=25)
    components: list[Component] = Field(min_length=1, max_length=3)
    scheduled_at: datetime
    operator: str = Field(min_length=1, max_length=50)
    notes: str = Field(default='', max_length=1000)

    @field_validator('turbine_ids', 'components')
    @classmethod
    def unique(cls, value):
        if len(set(value)) != len(value):
            raise ValueError('不可重复选择')
        return value


class TaskUpdate(Input):
    status: Literal['collecting', 'review', 'completed', 'cancelled']
    uninspected_reason: str = Field(default='', max_length=1000)


class EvidenceInput(Input):
    task_id: str
    turbine_id: str
    component: Component
    filename: str = Field(min_length=1, max_length=200)
    data_base64: str = Field(max_length=11_200_000)


class DefectInput(Input):
    evidence_id: str
    title: str = Field(min_length=2, max_length=100)
    location: str = Field(min_length=2, max_length=150)
    severity: Literal['high', 'medium', 'low']
    description: str = Field(default='', max_length=2000)


class DefectUpdate(Input):
    status: Literal['confirmed', 'dismissed', 'recheck', 'closed']
    note: str = Field(min_length=2, max_length=1000)
    evidence_id: str | None = None
