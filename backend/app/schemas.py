from pydantic import BaseModel, ConfigDict, Field


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)


class Customer(Input):
    tenure: int = Field(ge=0, le=1200)
    MonthlyCharges: float = Field(ge=0, le=100000)
    TotalCharges: float | None = Field(ge=0, le=100000000)
    gender: str
    SeniorCitizen: str
    Partner: str
    Dependents: str
    PhoneService: str
    MultipleLines: str
    InternetService: str
    OnlineSecurity: str
    OnlineBackup: str
    DeviceProtection: str
    TechSupport: str
    StreamingTV: str
    StreamingMovies: str
    Contract: str
    PaperlessBilling: str
    PaymentMethod: str


class Batch(Input):
    csv_text: str = Field(min_length=1, max_length=500000)


class Prediction(BaseModel):
    record: int
    risk: float
    flagged: bool
    segment: str


class Factor(BaseModel):
    name: str
    value: float


class Explanation(Prediction):
    unit: str
    base: float
    factors: list[Factor]
    summary: str


class Scenario(Input):
    lifetime_value: float = Field(ge=0, le=1e8)
    contact_cost: float = Field(ge=0, le=1e6)
    incentive: float = Field(ge=0, le=1e6)
    success: float = Field(ge=0, le=1)
    budget: float = Field(ge=0, le=1e9)
    threshold: float = Field(ge=0, le=1)


class Outcome(BaseModel):
    threshold: float
    selected: int
    cost: float
    avoided: float
    net: float


class Drift(Input):
    csv_text: str | None = Field(None, max_length=500000)
    tolerance: float = Field(default=0.15, gt=0, le=1)


class Shift(BaseModel):
    field: str
    method: str
    distance: float
    missing_reference: float
    missing_current: float
    unseen: list[str]
    warning: bool


class Summary(BaseModel):
    customers: int
    churned: int
    monthly: float
    missing: dict
    duplicate_ids: int
    iqr_outliers: dict
    numeric: dict
    correlations: dict
    segments: dict


class Metrics(BaseModel):
    winner: str
    threshold: float
    sizes: list[int]
    test: dict
    validation: dict
    test_batch_ms: float
    auc_interval: list[float]
    comparison: list[dict]
    importance: list[dict]
    errors: dict
