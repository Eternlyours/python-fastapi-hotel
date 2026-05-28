from datetime import date

from pydantic import BaseModel, Field, model_validator

from .enums import GuestType, StayStatus


class CheckInGuest(BaseModel):
    client_id: int = Field(gt=0)
    guest_type: GuestType = GuestType.additional


class CheckInCreate(BaseModel):
    room_id: int = Field(gt=0)
    booking_id: int | None = Field(default=None, gt=0)
    check_in_date: date
    planned_check_out_date: date | None = None
    comment: str | None = Field(default=None, max_length=500)
    guests: list[CheckInGuest] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_dates(self):
        # Плановый выезд не может быть раньше даты заселения.
        if (
            self.planned_check_out_date is not None
            and self.planned_check_out_date < self.check_in_date
        ):
            raise ValueError("Плановая дата выезда не может быть раньше даты заселения")
        return self

    @model_validator(mode="after")
    def validate_main_guest(self):
        # В проживании должен быть ровно один основной гость.
        main_guests_count = sum(
            1 for guest in self.guests if guest.guest_type == GuestType.main
        )
        if main_guests_count != 1:
            raise ValueError("В проживании должен быть ровно один основной гость")
        return self

    @model_validator(mode="after")
    def validate_unique_guests(self):
        # Клиент не должен повторяться дважды в одном заселении.
        client_ids = [guest.client_id for guest in self.guests]
        if len(client_ids) != len(set(client_ids)):
            raise ValueError("Список гостей содержит дублирующиеся client_id")
        return self


class CheckoutCreate(BaseModel):
    # Для выселения поддерживаем только итоговый статус "Выселен".
    status: StayStatus = StayStatus.checked_out
    # Если дата не передана, сервер подставит текущую дату автоматически.
    actual_check_out_date: date | None = None

    @model_validator(mode="after")
    def validate_checkout_payload(self):
        # Эндпоинт выселения работает только со статусом "Выселен".
        if self.status != StayStatus.checked_out:
            raise ValueError("Для выселения поддерживается только статус «Выселен»")
        return self



