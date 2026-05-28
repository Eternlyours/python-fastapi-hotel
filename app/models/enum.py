import enum



class UserRole(str, enum.Enum):
    admin = "Администратор"
    manager = "Менеджер"
    employee = "Сотрудник"
    client = "Клиент"


class EmployeePosition(str, enum.Enum):
    administrator = "Администратор"
    manager = "Менеджер"
    cleaner = "Уборщик"


class BookingStatus(str, enum.Enum):
    created = "Создано"
    confirmed = "Подтверждено"
    cancelled = "Отменено"
    checked_in = "Заселён"
    completed = "Выполнено"


class StayStatus(str, enum.Enum):
    active = "Проживает"
    checked_out = "Выселен"
    cancelled = "Отменено"


class GuestType(str, enum.Enum):
    main = "Основной гость"
    additional = "Дополнительный гость"


class InvoiceStatus(str, enum.Enum):
    created = "Создан"
    paid = "Оплачен"
    cancelled = "Отменён"


class CleaningScheduleType(str, enum.Enum):
    regular = "Основной график"
    temporary = "Временное изменение"
    replacement = "Замена"



