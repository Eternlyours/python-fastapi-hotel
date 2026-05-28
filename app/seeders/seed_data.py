from __future__ import annotations

import asyncio
import calendar
import random
from datetime import date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, select, text

from models import (
    AdditionalService,
    Booking,
    City,
    CleaningSchedule,
    Client,
    Employee,
    Floor,
    Invoice,
    Person,
    Room,
    RoomService,
    RoomType,
    Stay,
    StayGuest,
)
from models.enum import (
    BookingStatus,
    CleaningScheduleType,
    EmployeePosition,
    GuestType,
    InvoiceStatus,
    StayStatus,
)
from settings import db_settings


SEED_VALUE = 42
START_DATE = date(2026, 1, 1)
END_DATE = date.today()


LAST_NAMES = [
    "Иванов",
    "Петров",
    "Сидоров",
    "Кузнецов",
    "Смирнов",
    "Волков",
    "Соколов",
    "Попов",
    "Лебедев",
    "Козлов",
    "Новиков",
    "Морозов",
    "Егоров",
    "Павлов",
    "Семенов",
    "Голубев",
    "Беляев",
    "Федоров",
    "Зайцев",
    "Орлов",
]

MALE_FIRST_NAMES = [
    "Александр",
    "Андрей",
    "Артем",
    "Владимир",
    "Дмитрий",
    "Евгений",
    "Иван",
    "Кирилл",
    "Максим",
    "Михаил",
    "Николай",
    "Павел",
    "Роман",
    "Сергей",
    "Тимур",
    "Юрий",
]

FEMALE_FIRST_NAMES = [
    "Алина",
    "Альбина",
    "Анна",
    "Валерия",
    "Виктория",
    "Дарья",
    "Екатерина",
    "Елена",
    "Ирина",
    "Марина",
    "Мария",
    "Наталья",
    "Ольга",
    "Светлана",
    "Татьяна",
    "Лилия",
]

MALE_MIDDLE_NAMES = [
    "Александрович",
    "Андреевич",
    "Викторович",
    "Владимирович",
    "Дмитриевич",
    "Евгеньевич",
    "Иванович",
    "Максимович",
    "Михайлович",
    "Павлович",
    "Сергеевич",
    "Тимурович",
    "Юрьевич",
]

FEMALE_MIDDLE_NAMES = [
    "Александровна",
    "Андреевна",
    "Викторовна",
    "Владимировна",
    "Дмитриевна",
    "Евгеньевна",
    "Ивановна",
    "Максимовна",
    "Михайловна",
    "Павловна",
    "Сергеевна",
    "Тимуровна",
    "Юрьевна",
]

RUSSIAN_CITIES = [
    "Казань",
    "Москва",
    "Санкт-Петербург",
    "Уфа",
    "Самара",
    "Набережные Челны",
    "Нижний Новгород",
    "Екатеринбург",
    "Пермь",
    "Омск",
    "Тюмень",
    "Челябинск",
    "Новосибирск",
    "Красноярск",
    "Воронеж",
    "Саратов",
    "Волгоград",
    "Ростов-на-Дону",
    "Краснодар",
    "Астрахань",
    "Ижевск",
    "Киров",
    "Тольятти",
    "Оренбург",
    "Стерлитамак",
    "Альметьевск",
    "Бугульма",
    "Зеленодольск",
    "Чебоксары",
    "Йошкар-Ола",
]


def random_date(start: date, end: date) -> date:
    days = (end - start).days
    return start + timedelta(days=random.randint(0, days))


def to_decimal(value: int) -> Decimal:
    return Decimal(str(value))


def month_range(start: date, end: date) -> list[tuple[date, date]]:
    result: list[tuple[date, date]] = []
    cursor = date(start.year, start.month, 1)
    while cursor <= end:
        _, last_day = calendar.monthrange(cursor.year, cursor.month)
        month_start = cursor
        month_end = date(cursor.year, cursor.month, last_day)
        if month_start < start:
            month_start = start
        if month_end > end:
            month_end = end
        result.append((month_start, month_end))
        if cursor.month == 12:
            cursor = date(cursor.year + 1, 1, 1)
        else:
            cursor = date(cursor.year, cursor.month + 1, 1)
    return result


def generate_person(index: int, is_female: bool) -> Person:
    last_name = LAST_NAMES[index % len(LAST_NAMES)]
    if is_female:
        first_name = FEMALE_FIRST_NAMES[index % len(FEMALE_FIRST_NAMES)]
        middle_name = FEMALE_MIDDLE_NAMES[index % len(FEMALE_MIDDLE_NAMES)]
    else:
        first_name = MALE_FIRST_NAMES[index % len(MALE_FIRST_NAMES)]
        middle_name = MALE_MIDDLE_NAMES[index % len(MALE_MIDDLE_NAMES)]

    passport_series = 4000 + (index % 5000)
    passport_number = 100000 + index
    phone_tail = 1000000 + index

    return Person(
        last_name=last_name,
        first_name=first_name,
        middle_name=middle_name,
        passport_number=f"{passport_series} {passport_number}",
        phone=f"+7 9{phone_tail:07d}",
    )


async def truncate_tables() -> None:
    truncate_query = text(
        """
        TRUNCATE TABLE
            photos,
            invoices,
            stay_guests,
            stays,
            bookings,
            room_services,
            additional_services,
            cleaning_schedules,
            employees,
            clients,
            rooms,
            room_types,
            floors,
            cities
        RESTART IDENTITY CASCADE;
        """
    )
    cleanup_persons_query = text(
        """
        DELETE FROM persons p
        WHERE NOT EXISTS (
            SELECT 1
            FROM users u
            WHERE u.person_id = p.id
        );
        """
    )
    async with db_settings.session_factory() as session:
        await session.execute(truncate_query)
        await session.execute(cleanup_persons_query)
        await session.commit()


async def seed() -> None:
    random.seed(SEED_VALUE)

    await truncate_tables()

    async with db_settings.session_factory() as session:
        max_person_id = await session.scalar(select(func.max(Person.id)))
        person_seed_offset = int(max_person_id or 0) + 10_000

        cities = [City(name=name) for name in RUSSIAN_CITIES]
        session.add_all(cities)

        room_types = [
            RoomType(
                name="Одноместный",
                default_capacity=1,
                default_price=to_decimal(2200),
                description="Номер для одного гостя",
            ),
            RoomType(
                name="Двухместный",
                default_capacity=2,
                default_price=to_decimal(4200),
                description="Стандартный двухместный номер",
            ),
            RoomType(
                name="Трехместный",
                default_capacity=3,
                default_price=to_decimal(6200),
                description="Номер для семьи или небольшой группы",
            ),
            RoomType(
                name="Семейный",
                default_capacity=4,
                default_price=to_decimal(8600),
                description="Просторный номер для семьи",
            ),
            RoomType(
                name="Люкс",
                default_capacity=2,
                default_price=to_decimal(13000),
                description="Номер повышенной комфортности",
            ),
        ]
        session.add_all(room_types)

        floors = [
            Floor(number=floor_number, description=f"{floor_number} этаж")
            for floor_number in range(1, 6)
        ]
        session.add_all(floors)

        service_payload = [
            ("Фен", 900),
            ("Микроволновка", 2400),
            ("Чайник", 1100),
            ("Холодильник", 3000),
            ("Телевизор", 3200),
            ("Кондиционер", 3500),
            ("Утюг", 800),
            ("Гладильная доска", 700),
            ("Сейф", 1500),
            ("Мини-бар", 2800),
            ("Кофемашина", 3400),
            ("Wi-Fi роутер", 1300),
            ("Обогреватель", 1700),
            ("Настольная лампа", 500),
            ("Набор посуды", 1200),
            ("Ортопедический матрас", 2600),
            ("Тостер", 1600),
            ("Увлажнитель воздуха", 2100),
            ("Вентилятор", 1400),
            ("Электронные весы", 600),
            ("Плед", 700),
            ("Зарядная станция", 1800),
        ]
        additional_services = [
            AdditionalService(
                name=name,
                description=f"{name} в номере",
                price=to_decimal(price),
                is_paid=price >= 2000,
                is_active=True,
            )
            for name, price in service_payload
        ]
        session.add_all(additional_services)

        await session.flush()

        employees: list[Employee] = []
        employee_people: list[Person] = []
        # Формируем компактный состав персонала: 1 администратор, 1 менеджер и 5 уборщиков.
        for i in range(7):
            person = generate_person(
                person_seed_offset + i + 1,
                is_female=(i % 2 == 0),
            )
            employee_people.append(person)
            session.add(person)
        await session.flush()

        for i, person in enumerate(employee_people):
            if i == 0:
                position = EmployeePosition.administrator
            elif i == 1:
                position = EmployeePosition.manager
            else:
                position = EmployeePosition.cleaner

            employee = Employee(
                person_id=person.id,
                position=position,
                is_active=True,
                hired_at=random_date(date(2023, 1, 1), date(2025, 1, 31)),
                fired_at=None,
            )
            employees.append(employee)
        session.add_all(employees)

        client_people: list[Person] = []
        clients: list[Client] = []
        clients_count = 15
        for i in range(clients_count):
            person = generate_person(
                person_seed_offset + i + 1000,
                is_female=(i % 3 == 0),
            )
            client_people.append(person)
            session.add(person)
        await session.flush()

        for i, person in enumerate(client_people):
            client = Client(
                person_id=person.id,
                city_id=random.choice(cities).id,
            )
            clients.append(client)
        session.add_all(clients)

        await session.flush()

        weighted_types = (
            [room_types[0]] * 25
            + [room_types[1]] * 40
            + [room_types[2]] * 20
            + [room_types[3]] * 10
            + [room_types[4]] * 5
        )
        rooms: list[Room] = []
        for floor in floors:
            for ordinal in range(1, 16):
                room_type = random.choice(weighted_types)
                base_price = int(room_type.default_price)
                delta = random.randint(-700, 2400)
                raw_price = max(1500, min(15000, base_price + delta))
                room = Room(
                    number=f"{floor.number}{ordinal:02d}",
                    floor_id=floor.id,
                    room_type_id=room_type.id,
                    capacity=room_type.default_capacity,
                    daily_price=to_decimal(raw_price),
                    phone=f"{floor.number}{ordinal:02d}",
                    is_active=True,
                )
                rooms.append(room)
        session.add_all(rooms)
        await session.flush()

        room_services: list[RoomService] = []
        for room in rooms:
            services_amount = random.randint(5, 9)
            selected = random.sample(additional_services, services_amount)
            for service in selected:
                room_services.append(
                    RoomService(
                        room_id=room.id,
                        service_id=service.id,
                        quantity=1,
                        comment="Установлено в номере",
                    )
                )
        session.add_all(room_services)

        bookings: list[Booking] = []
        stays: list[Stay] = []
        stay_guests: list[StayGuest] = []
        invoices: list[Invoice] = []
        invoice_seq = 1

        # Заполняем проживание не по всем номерам, чтобы набор данных оставался компактным и читаемым.
        populated_rooms = random.sample(rooms, k=min(28, len(rooms)))

        for room in populated_rooms:
            cursor = START_DATE
            while cursor <= END_DATE:
                cursor += timedelta(days=random.randint(4, 12))
                if cursor > END_DATE:
                    break

                if random.random() < 0.35:
                    continue

                stay_days = random.randint(2, 8)
                planned_checkout = cursor + timedelta(days=stay_days)
                is_active_stay = planned_checkout >= END_DATE and random.random() < 0.45

                if is_active_stay:
                    checkout = None
                    booking_status = BookingStatus.checked_in
                    stay_status = StayStatus.active
                    invoice_needed = False
                else:
                    actual_checkout = min(planned_checkout, END_DATE)
                    if actual_checkout <= cursor:
                        break
                    checkout = actual_checkout
                    booking_status = BookingStatus.completed
                    stay_status = StayStatus.checked_out
                    invoice_needed = True

                guest_count = random.randint(1, room.capacity)
                selected_clients = random.sample(clients, guest_count)

                booking = Booking(
                    room_id=room.id,
                    main_client_id=selected_clients[0].id,
                    date_from=cursor,
                    date_to=planned_checkout,
                    guest_count=guest_count,
                    status=booking_status,
                )
                bookings.append(booking)
                session.add(booking)
                await session.flush()

                stay = Stay(
                    room_id=room.id,
                    booking_id=booking.id,
                    check_in_date=cursor,
                    planned_check_out_date=planned_checkout,
                    actual_check_out_date=checkout,
                    status=stay_status,
                    price_per_day=room.daily_price,
                )
                stays.append(stay)
                session.add(stay)
                await session.flush()

                stay_guests.append(
                    StayGuest(
                        stay_id=stay.id,
                        client_id=selected_clients[0].id,
                        guest_type=GuestType.main,
                    )
                )
                for extra_client in selected_clients[1:]:
                    stay_guests.append(
                        StayGuest(
                            stay_id=stay.id,
                            client_id=extra_client.id,
                            guest_type=GuestType.additional,
                        )
                    )

                if invoice_needed and checkout is not None:
                    stay_days = (checkout - cursor).days or 1
                    total_amount = stay.price_per_day * Decimal(stay_days)
                    invoices.append(
                        Invoice(
                            stay_id=stay.id,
                            invoice_number=f"СЧ-{checkout.year}-{invoice_seq:06d}",
                            issued_at=datetime.combine(
                                checkout, datetime.min.time()
                            ),
                            days_count=stay_days,
                            price_per_day=stay.price_per_day,
                            total_amount=total_amount,
                            status=InvoiceStatus.paid,
                        )
                    )
                    invoice_seq += 1
                    cursor = checkout + timedelta(days=random.randint(2, 7))
                else:
                    # Активное проживание оставляем последним событием по номеру.
                    cursor = END_DATE + timedelta(days=1)

        session.add_all(stay_guests)
        session.add_all(invoices)

        cleaners = [
            employee
            for employee in employees
            if employee.position == EmployeePosition.cleaner
        ]
        monthly_ranges = month_range(START_DATE, END_DATE)
        cleaning_items: list[CleaningSchedule] = []

        # Формируем помесячный график уборки с 01.01.2026.
        # Каждый из пяти уборщиков закрепляется за одним этажом на месяц,
        # а в следующем месяце назначения циклически сдвигаются.
        for month_index, (month_start, month_end) in enumerate(monthly_ranges):
            cleaner_cycle_start = month_index % len(cleaners)
            month_cleaners = [
                cleaners[(cleaner_cycle_start + idx) % len(cleaners)]
                for idx in range(len(cleaners))
            ]

            for floor_idx, floor in enumerate(floors):
                base_cleaner = month_cleaners[floor_idx]
                cleaning_items.append(
                    CleaningSchedule(
                        employee_id=base_cleaner.id,
                        floor_id=floor.id,
                        start_date=month_start,
                        end_date=month_end,
                        schedule_type=CleaningScheduleType.regular,
                        comment="Основной график уборки",
                    )
                )

        session.add_all(cleaning_items)
        await session.commit()

        print("Сидирование завершено.")
        print(f"Городов: {len(cities)}")
        print(f"Этажей: {len(floors)}")
        print(f"Типов номеров: {len(room_types)}")
        print(f"Номеров: {len(rooms)}")
        print(f"Доп. услуг: {len(additional_services)}")
        print(f"Сотрудников: {len(employees)}")
        print(f"Клиентов: {len(clients)}")
        print(f"Бронирований: {len(bookings)}")
        print(f"Проживаний: {len(stays)}")
        print(f"Гостей в проживаниях: {len(stay_guests)}")
        print(f"Счетов: {len(invoices)}")
        print(f"Записей графика уборки: {len(cleaning_items)}")


if __name__ == "__main__":
    asyncio.run(seed())



