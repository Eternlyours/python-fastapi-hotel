import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from "antd";
import dayjs from "dayjs";
import {
  cancelBooking,
  createBooking,
  getBookings,
  updateBooking,
} from "../api/bookingsApi.js";
import { createClient, getClients } from "../api/clientsApi.js";
import { getCities } from "../api/citiesApi.js";
import { createPerson } from "../api/personsApi.js";
import { getAvailability, getRooms } from "../api/roomsApi.js";
import { checkInStay, getStays } from "../api/staysApi.js";
import RoomMap from "../components/rooms/RoomMap.jsx";
import { getBookedRoomIdsForDate, getTodayIso } from "../utils/bookingUtils.js";
import { buildRoomCard } from "../utils/roomMapUtils.js";
import {
  getRoomBookingsNextTwoMonths,
  getRoomStaysNextTwoMonths,
  mapBookingRows,
  mapStayRows,
} from "../utils/staysUtils.js";

const { Text, Title } = Typography;

const BOOKING_STATUS_OPTIONS = [
  "Создано",
  "Подтверждено",
  "Отменено",
  "Заселён",
  "Выполнено",
];

const GUEST_TYPE_MAIN = "Основной гость";
const GUEST_TYPE_ADDITIONAL = "Дополнительный гость";

function fullName(person) {
  if (!person) return "Не указано";
  return [person.last_name, person.first_name, person.middle_name].filter(Boolean).join(" ");
}

function formatClientLabel(client) {
  if (!client) return "Клиент не найден";
  const city = client.city?.name ? `, ${client.city.name}` : "";
  return `${fullName(client.person)}${city}`;
}

function formatPrice(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function normalizeError(error, fallback) {
  return error?.response?.data?.detail ?? fallback;
}

function roomStatusText(status) {
  if (status === "free") return "Свободен";
  if (status === "partial") return "Частично занят";
  if (status === "occupied") return "Занято";
  return "Не активен";
}

function roomStatusColor(status) {
  if (status === "free") return "green";
  if (status === "partial") return "gold";
  if (status === "occupied") return "red";
  return "default";
}

function resolvePhotoUrl(url) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
  return `${apiBaseUrl}${url}`;
}

function buildPersonPayload(values) {
  return {
    last_name: values.last_name?.trim(),
    first_name: values.first_name?.trim(),
    middle_name: values.middle_name?.trim() || null,
    passport_number: values.passport_number?.trim(),
    phone: values.phone?.trim(),
  };
}

export default function BookingsPage({ selectedKey, refreshToken, onNavigateSection }) {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [bookings, setBookings] = useState([]);
  const [stays, setStays] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [clients, setClients] = useState([]);
  const [cities, setCities] = useState([]);
  const [availability, setAvailability] = useState(null);

  const [createdBooking, setCreatedBooking] = useState(null);
  const [checkinResult, setCheckinResult] = useState(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState(null);

  const [isQuickCheckinModalOpen, setIsQuickCheckinModalOpen] = useState(false);
  const [quickCheckinBooking, setQuickCheckinBooking] = useState(null);

  const [isCreateClientModalOpen, setIsCreateClientModalOpen] = useState(false);

  const [editForm] = Form.useForm();
  const [checkinForm] = Form.useForm();
  const [createClientForm] = Form.useForm();

  const [createStep, setCreateStep] = useState("1");
  const [createDraft, setCreateDraft] = useState({
    room_id: null,
    main_client_id: null,
    date_from: dayjs(),
    date_to: dayjs().add(1, "day"),
    guest_count: 1,
    status: "Подтверждено",
  });
  const [roomFilters, setRoomFilters] = useState({
    floorId: "all",
    roomTypeId: "all",
    capacity: "all",
    priceMin: null,
    priceMax: null,
  });
  const [bookingsListFilters, setBookingsListFilters] = useState({
    status: "all",
    clientFio: "",
    clientCity: "",
    sortDate: "desc",
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [bookingsData, staysData, roomsData, clientsData, citiesData] = await Promise.all([
        getBookings({ limit: 500, offset: 0 }),
        getStays({ limit: 500, offset: 0 }),
        getRooms({ limit: 500, offset: 0 }),
        getClients({ limit: 500, offset: 0 }),
        getCities({ limit: 500, offset: 0 }),
      ]);
      setBookings(bookingsData);
      setStays(staysData);
      setRooms(roomsData.filter((room) => room.is_active));
      setClients(clientsData);
      setCities(citiesData);

      setCreateDraft((prev) => {
        if (prev.room_id && roomsData.some((room) => room.id === prev.room_id)) {
          return prev;
        }
        return { ...prev, room_id: roomsData[0]?.id ?? null };
      });
    } catch {
      message.error("Не удалось загрузить данные по бронированиям");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (["bookingsAll", "bookingsCreate", "bookingsCheckIn"].includes(selectedKey)) {
      loadData();
    }
  }, [selectedKey, refreshToken]);

  useEffect(() => {
    let ignore = false;

    async function loadAvailability() {
      try {
        const data = await getAvailability(createDraft.date_from.format("YYYY-MM-DD"));
        if (!ignore) setAvailability(data);
      } catch {
        if (!ignore) setAvailability(null);
      }
    }

    if (selectedKey === "bookingsCreate") {
      loadAvailability();
    }

    return () => {
      ignore = true;
    };
  }, [selectedKey, createDraft.date_from, refreshToken]);

  const roomsById = useMemo(() => new Map(rooms.map((room) => [room.id, room])), [rooms]);
  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === createDraft.room_id) ?? null,
    [rooms, createDraft.room_id]
  );
  const selectedMainClient = useMemo(
    () => clients.find((client) => client.id === createDraft.main_client_id) ?? null,
    [clients, createDraft.main_client_id]
  );

  const clientOptions = useMemo(
    () =>
      clients.map((client) => ({
        value: client.id,
        label: formatClientLabel(client),
        searchText: `${fullName(client.person)} ${client.city?.name ?? ""}`,
      })),
    [clients]
  );

  const checkinBookingOptions = useMemo(
    () =>
      bookings
        .filter((booking) => booking.status === "Создано" || booking.status === "Подтверждено")
        .map((booking) => ({
          value: booking.id,
          label: `Бронь №${booking.id} • №${booking.room?.number} • ${booking.date_from} - ${booking.date_to}`,
          searchText: `${booking.id} ${booking.room?.number ?? ""} ${fullName(booking.main_client?.person)}`,
        })),
    [bookings]
  );

  const availabilityByRoomId = useMemo(() => {
    const map = new Map();
    for (const item of availability?.rooms ?? []) {
      map.set(item.room.id, item);
    }
    return map;
  }, [availability]);

  const bookedRoomIdsToday = useMemo(
    () => getBookedRoomIdsForDate(bookings, getTodayIso()),
    [bookings]
  );

  const roomCards = useMemo(
    () =>
      rooms.map((room) => {
        const availabilityItem = availabilityByRoomId.get(room.id);
        return buildRoomCard({
          room,
          availabilityItem,
          isBookedToday: bookedRoomIdsToday.has(room.id),
        });
      }),
    [rooms, availabilityByRoomId, bookedRoomIdsToday]
  );

  const floorOptions = useMemo(() => {
    const map = new Map();
    for (const room of rooms) {
      if (room.floor?.id) {
        map.set(room.floor.id, { value: room.floor.id, label: `${room.floor.number} этаж` });
      }
    }
    return [{ value: "all", label: "Все этажи" }, ...Array.from(map.values())];
  }, [rooms]);

  const roomTypeOptions = useMemo(() => {
    const map = new Map();
    for (const room of rooms) {
      if (room.room_type?.id) {
        map.set(room.room_type.id, { value: room.room_type.id, label: room.room_type.name });
      }
    }
    return [{ value: "all", label: "Все типы" }, ...Array.from(map.values())];
  }, [rooms]);

  const capacityOptions = useMemo(() => {
    const values = new Set(rooms.map((room) => room.capacity));
    return [
      { value: "all", label: "Вместимость любая" },
      ...Array.from(values)
        .sort((a, b) => a - b)
        .map((value) => ({ value, label: `${value} мест` })),
    ];
  }, [rooms]);

  const filteredRoomCards = useMemo(
    () =>
      roomCards.filter((roomCard) => {
        const room = roomsById.get(roomCard.id);
        if (!room) return false;
        if (roomFilters.floorId !== "all" && room.floor_id !== roomFilters.floorId) return false;
        if (roomFilters.roomTypeId !== "all" && room.room_type_id !== roomFilters.roomTypeId) return false;
        if (roomFilters.capacity !== "all" && roomCard.capacity !== roomFilters.capacity) return false;
        if (roomFilters.priceMin !== null && Number(roomCard.dailyPrice) < Number(roomFilters.priceMin)) {
          return false;
        }
        if (roomFilters.priceMax !== null && Number(roomCard.dailyPrice) > Number(roomFilters.priceMax)) {
          return false;
        }
        return true;
      }),
    [roomCards, roomFilters, roomsById]
  );

  const selectedRoomCard = useMemo(
    () => roomCards.find((room) => room.id === createDraft.room_id) ?? null,
    [roomCards, createDraft.room_id]
  );
  const selectedRoomUpcomingStays = useMemo(
    () => mapStayRows(getRoomStaysNextTwoMonths(stays, createDraft.room_id)),
    [stays, createDraft.room_id]
  );
  const selectedRoomUpcomingBookings = useMemo(
    () => mapBookingRows(getRoomBookingsNextTwoMonths(bookings, createDraft.room_id)),
    [bookings, createDraft.room_id]
  );

  const selectedRoomPhoto = useMemo(() => {
    if (!selectedRoom?.photos?.length) return null;
    const mainPhoto = selectedRoom.photos.find((photo) => photo.is_main) ?? selectedRoom.photos[0];
    return resolvePhotoUrl(mainPhoto?.url);
  }, [selectedRoom]);

  const upcomingStaysColumns = [
    { title: "ID", dataIndex: "id", key: "id", width: 70 },
    { title: "Заезд", dataIndex: "check_in_date", key: "check_in_date", width: 120 },
    {
      title: "План выезда",
      dataIndex: "planned_check_out_date",
      key: "planned_check_out_date",
      width: 120,
      render: (value) => value ?? "—",
    },
    {
      title: "Факт выезда",
      dataIndex: "actual_check_out_date",
      key: "actual_check_out_date",
      width: 120,
      render: (value) => value ?? "—",
    },
    { title: "Плательщик", dataIndex: "main_guest_name", key: "main_guest_name" },
    {
      title: "Статус",
      dataIndex: "status",
      key: "status",
      width: 130,
      render: (value) => <Tag>{value}</Tag>,
    },
  ];

  const upcomingBookingsColumns = [
    { title: "ID", dataIndex: "id", key: "id", width: 70 },
    { title: "С", dataIndex: "date_from", key: "date_from", width: 120 },
    { title: "По", dataIndex: "date_to", key: "date_to", width: 120 },
    { title: "Клиент", dataIndex: "main_client_name", key: "main_client_name" },
    { title: "Гостей", dataIndex: "guest_count", key: "guest_count", width: 90 },
    {
      title: "Статус",
      dataIndex: "status",
      key: "status",
      width: 130,
      render: (value) => <Tag>{value}</Tag>,
    },
  ];

  const handleCreateBooking = async () => {
    if (!createDraft.room_id) {
      message.warning("Выберите номер");
      return;
    }
    if (!createDraft.main_client_id) {
      message.warning("Выберите клиента");
      setCreateStep("2");
      return;
    }
    if (createDraft.date_to.isBefore(createDraft.date_from, "day") || createDraft.date_to.isSame(createDraft.date_from, "day")) {
      message.warning("Дата выезда должна быть позже даты заезда");
      setCreateStep("3");
      return;
    }

    const room = roomsById.get(createDraft.room_id);
    if (!room) {
      message.error("Номер не найден");
      return;
    }
    if (Number(createDraft.guest_count) > Number(room.capacity)) {
      message.error(`Количество гостей не должно превышать ${room.capacity}`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        room_id: createDraft.room_id,
        main_client_id: createDraft.main_client_id,
        date_from: createDraft.date_from.format("YYYY-MM-DD"),
        date_to: createDraft.date_to.format("YYYY-MM-DD"),
        guest_count: Number(createDraft.guest_count),
        status: createDraft.status,
      };
      const created = await createBooking(payload);
      setCreatedBooking(created);
      message.success(`Бронь №${created.id} создана`);
      setCreateStep("1");
      setCreateDraft({
        room_id: created.room_id,
        main_client_id: created.main_client_id,
        date_from: dayjs(),
        date_to: dayjs().add(1, "day"),
        guest_count: 1,
        status: "Подтверждено",
      });
      await loadData();
    } catch (error) {
      message.error(normalizeError(error, "Не удалось создать бронь"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateClient = async (values) => {
    setSubmitting(true);
    try {
      const person = await createPerson(buildPersonPayload(values));
      const createdClient = await createClient({ person_id: person.id, city_id: values.city_id });
      await loadData();
      setCreateDraft((prev) => ({ ...prev, main_client_id: createdClient.id }));
      setIsCreateClientModalOpen(false);
      createClientForm.resetFields();
      message.success("Клиент создан");
    } catch (error) {
      message.error(normalizeError(error, "Не удалось создать клиента"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (booking) => {
    setEditingBooking(booking);
    editForm.setFieldsValue({
      room_id: booking.room_id,
      main_client_id: booking.main_client_id,
      date_from: dayjs(booking.date_from),
      date_to: dayjs(booking.date_to),
      guest_count: booking.guest_count,
      status: booking.status,
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateBooking = async (values) => {
    if (!editingBooking) return;
    const room = roomsById.get(values.room_id);
    if (!room) {
      message.error("Номер не найден");
      return;
    }
    if (values.guest_count > room.capacity) {
      message.error(`Количество гостей не должно превышать ${room.capacity}`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        room_id: values.room_id,
        main_client_id: values.main_client_id,
        date_from: values.date_from.format("YYYY-MM-DD"),
        date_to: values.date_to.format("YYYY-MM-DD"),
        guest_count: values.guest_count,
        status: values.status,
      };
      await updateBooking(editingBooking.id, payload);
      message.success("Бронирование обновлено");
      setIsEditModalOpen(false);
      setEditingBooking(null);
      await loadData();
    } catch (error) {
      message.error(normalizeError(error, "Не удалось обновить бронирование"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await cancelBooking(bookingId);
      message.success("Бронирование отменено");
      await loadData();
    } catch (error) {
      message.error(normalizeError(error, "Не удалось отменить бронирование"));
    }
  };

  const handleOpenQuickCheckin = (booking) => {
    setQuickCheckinBooking(booking);
    checkinForm.setFieldsValue({
      booking_id: booking.id,
      check_in_date: dayjs(),
      planned_check_out_date: dayjs(booking.date_to),
      additional_client_ids: [],
      comment: "",
    });
    setIsQuickCheckinModalOpen(true);
  };

  const handleCheckinByBooking = async (values) => {
    const booking = bookings.find((item) => item.id === values.booking_id);
    if (!booking) {
      message.error("Бронирование не найдено");
      return;
    }

    const uniqueAdditional = Array.from(new Set(values.additional_client_ids || [])).filter(
      (clientId) => clientId !== booking.main_client_id
    );

    const guests = [
      { client_id: booking.main_client_id, guest_type: GUEST_TYPE_MAIN },
      ...uniqueAdditional.map((clientId) => ({
        client_id: clientId,
        guest_type: GUEST_TYPE_ADDITIONAL,
      })),
    ];

    setSubmitting(true);
    try {
      const payload = {
        room_id: booking.room_id,
        booking_id: booking.id,
        check_in_date: values.check_in_date.format("YYYY-MM-DD"),
        planned_check_out_date: values.planned_check_out_date
          ? values.planned_check_out_date.format("YYYY-MM-DD")
          : null,
        comment: values.comment?.trim() || null,
        guests,
      };
      const stay = await checkInStay(payload);
      setCheckinResult(stay);
      message.success(`Гость заселен по брони №${booking.id}`);
      setIsQuickCheckinModalOpen(false);
      checkinForm.resetFields();
      await loadData();
      onNavigateSection?.("staysAll");
    } catch (error) {
      message.error(normalizeError(error, "Не удалось заселить по бронированию"));
    } finally {
      setSubmitting(false);
    }
  };

  const allBookingsColumns = [
    { title: "ID", dataIndex: "id", width: 70 },
    {
      title: "Гость",
      key: "client",
      render: (_, row) => formatClientLabel(row.main_client),
    },
    {
      title: "Номер",
      key: "room",
      width: 140,
      render: (_, row) => `? ${row.room?.number ?? row.room_id}`,
    },
    {
      title: "Город",
      key: "city",
      width: 170,
      render: (_, row) => row.main_client?.city?.name ?? "—",
    },
    { title: "Заезд", dataIndex: "date_from", width: 130 },
    { title: "Выезд", dataIndex: "date_to", width: 130 },
    { title: "Гостей", dataIndex: "guest_count", width: 90 },
    {
      title: "Статус",
      dataIndex: "status",
      width: 150,
      render: (status) => <Tag>{status}</Tag>,
    },
    {
      title: "Действия",
      key: "actions",
      width: 290,
      render: (_, row) => {
        const canCheckIn = row.status === "Создано" || row.status === "Подтверждено";
        const canCancel =
          row.status !== "Отменено" &&
          row.status !== "Заселён" &&
          row.status !== "Выполнено";
        return (
          <Space size={4}>
            <Button type="link" onClick={() => handleOpenEdit(row)}>
              Редактировать
            </Button>
            <Button type="link" disabled={!canCheckIn} onClick={() => handleOpenQuickCheckin(row)}>
              Заселить
            </Button>
            <Popconfirm
              title="Отменить бронирование?"
              okText="Отменить"
              cancelText="Назад"
              disabled={!canCancel}
              onConfirm={() => handleCancelBooking(row.id)}
            >
              <Button type="link" danger disabled={!canCancel}>
                Отменить
              </Button>
            </Popconfirm>
          </Space>
        );
      },
    },
  ];

  const bookingStatuses = useMemo(() => {
    const statuses = Array.from(new Set(bookings.map((item) => item.status).filter(Boolean)));
    return [{ value: "all", label: "Все статусы" }, ...statuses.map((status) => ({ value: status, label: status }))];
  }, [bookings]);

  const filteredBookingsForList = useMemo(() => {
    const fioFilter = bookingsListFilters.clientFio.trim().toLowerCase();
    const cityFilter = bookingsListFilters.clientCity.trim().toLowerCase();
    const result = bookings.filter((item) => {
      if (bookingsListFilters.status !== "all" && item.status !== bookingsListFilters.status) return false;
      const fio = fullName(item.main_client?.person).toLowerCase();
      const city = String(item.main_client?.city?.name ?? "").toLowerCase();
      if (fioFilter && !fio.includes(fioFilter)) return false;
      if (cityFilter && !city.includes(cityFilter)) return false;
      return true;
    });
    return result.sort((a, b) => {
      const left = dayjs(a.date_from).valueOf();
      const right = dayjs(b.date_from).valueOf();
      return bookingsListFilters.sortDate === "asc" ? left - right : right - left;
    });
  }, [bookings, bookingsListFilters]);

  const renderCreateBookingStep1 = () => (
    <div className="checkin-room-layout">
      <div className="checkin-room-main">
        <div className="checkin-room-filters">
          <Select
            value={roomFilters.floorId}
            options={floorOptions}
            onChange={(value) => setRoomFilters((prev) => ({ ...prev, floorId: value }))}
          />
          <Select
            value={roomFilters.roomTypeId}
            options={roomTypeOptions}
            onChange={(value) => setRoomFilters((prev) => ({ ...prev, roomTypeId: value }))}
          />
          <Select
            value={roomFilters.capacity}
            options={capacityOptions}
            onChange={(value) => setRoomFilters((prev) => ({ ...prev, capacity: value }))}
          />
          <Input
            type="number"
            placeholder="Цена от"
            value={roomFilters.priceMin ?? ""}
            onChange={(event) =>
              setRoomFilters((prev) => ({
                ...prev,
                priceMin: event.target.value ? Number(event.target.value) : null,
              }))
            }
          />
          <Input
            type="number"
            placeholder="Цена до"
            value={roomFilters.priceMax ?? ""}
            onChange={(event) =>
              setRoomFilters((prev) => ({
                ...prev,
                priceMax: event.target.value ? Number(event.target.value) : null,
              }))
            }
          />
        </div>

        <Card className="checkin-room-grid-card">
          <RoomMap
            rooms={filteredRoomCards}
            selectedRoomId={createDraft.room_id}
            onSelectRoom={(room) => setCreateDraft((prev) => ({ ...prev, room_id: room.id }))}
          />
        </Card>

        <Card title="Заселения и бронирования на ближайшие 2 месяца">
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <Table
              rowKey="key"
              size="small"
              columns={upcomingStaysColumns}
              dataSource={selectedRoomUpcomingStays}
              loading={loading}
              pagination={{ pageSize: 5, showSizeChanger: false }}
              locale={{ emptyText: "Нет заселений на ближайшие 2 месяца" }}
              scroll={{ x: 800 }}
            />
            <Table
              rowKey="key"
              size="small"
              columns={upcomingBookingsColumns}
              dataSource={selectedRoomUpcomingBookings}
              loading={loading}
              pagination={{ pageSize: 5, showSizeChanger: false }}
              locale={{ emptyText: "Нет бронирований на ближайшие 2 месяца" }}
              scroll={{ x: 800 }}
            />
          </Space>
        </Card>
      </div>

      <Card title="Выбранный номер">
        {selectedRoom && selectedRoomCard ? (
          <Space direction="vertical" style={{ width: "100%" }}>
            <Space>
              <Title level={2} style={{ margin: 0 }}>
                {selectedRoom.number}
              </Title>
              <Tag color={roomStatusColor(selectedRoomCard.status)}>
                {roomStatusText(selectedRoomCard.status)}
              </Tag>
            </Space>

            <Descriptions column={1} size="small">
              <Descriptions.Item label="Этаж">{selectedRoom.floor?.number} этаж</Descriptions.Item>
              <Descriptions.Item label="Тип номера">{selectedRoom.room_type?.name}</Descriptions.Item>
              <Descriptions.Item label="Вместимость">{selectedRoom.capacity}</Descriptions.Item>
              <Descriptions.Item label="Свободно мест">{selectedRoomCard.freePlaces}</Descriptions.Item>
              <Descriptions.Item label="Цена за сутки">{formatPrice(selectedRoom.daily_price)}</Descriptions.Item>
              <Descriptions.Item label="Телефон">{selectedRoom.phone || "Не указан"}</Descriptions.Item>
              <Descriptions.Item label="Оснащение">
                {selectedRoom.room_services?.length
                  ? selectedRoom.room_services
                      .map((item) => item.service?.name)
                      .filter(Boolean)
                      .join(", ")
                  : "Не указано"}
              </Descriptions.Item>
            </Descriptions>

            {selectedRoomPhoto ? (
              <img src={selectedRoomPhoto} alt={`Номер ${selectedRoom.number}`} className="room-details-photo" />
            ) : (
              <Alert type="info" showIcon message="Фотография номера пока не загружена" />
            )}
          </Space>
        ) : (
          <Alert type="info" showIcon message="Выберите номер на карте" />
        )}
      </Card>
    </div>
  );

  const renderCreateBookingStep2 = () => (
    <Card title="Клиент">
      <Space direction="vertical" size={12} style={{ width: "100%" }}>
        <Select
          showSearch
          placeholder="Выберите клиента"
          value={createDraft.main_client_id}
          options={clientOptions}
          optionFilterProp="searchText"
          onChange={(value) => setCreateDraft((prev) => ({ ...prev, main_client_id: value }))}
        />

        <Button onClick={() => setIsCreateClientModalOpen(true)}>Создать нового клиента</Button>

        {selectedMainClient ? (
          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item label="ФИО">{fullName(selectedMainClient.person)}</Descriptions.Item>
            <Descriptions.Item label="Паспорт">{selectedMainClient.person?.passport_number}</Descriptions.Item>
            <Descriptions.Item label="Телефон">{selectedMainClient.person?.phone}</Descriptions.Item>
            <Descriptions.Item label="Город">{selectedMainClient.city?.name}</Descriptions.Item>
          </Descriptions>
        ) : (
          <Alert type="warning" showIcon message="Клиент пока не выбран" />
        )}
      </Space>
    </Card>
  );

  const renderCreateBookingStep3 = () => (
    <Card title="Информация о бронировании">
      <Space direction="vertical" size={12} style={{ width: "100%" }}>
        <Space wrap>
          <DatePicker
            value={createDraft.date_from}
            format="DD.MM.YYYY"
            onChange={(value) =>
              setCreateDraft((prev) => ({
                ...prev,
                date_from: value ?? dayjs(),
              }))
            }
          />
          <DatePicker
            value={createDraft.date_to}
            format="DD.MM.YYYY"
            onChange={(value) =>
              setCreateDraft((prev) => ({
                ...prev,
                date_to: value ?? dayjs().add(1, "day"),
              }))
            }
          />
          <InputNumber
            min={1}
            max={selectedRoom?.capacity ?? 20}
            value={createDraft.guest_count}
            onChange={(value) => setCreateDraft((prev) => ({ ...prev, guest_count: value ?? 1 }))}
            placeholder="Гостей"
          />
          <Select
            style={{ minWidth: 180 }}
            value={createDraft.status}
            options={BOOKING_STATUS_OPTIONS.map((value) => ({ value, label: value }))}
            onChange={(value) => setCreateDraft((prev) => ({ ...prev, status: value }))}
          />
        </Space>

        <Descriptions bordered size="small" column={1}>
          <Descriptions.Item label="Номер">{selectedRoom ? `№${selectedRoom.number}` : "Не выбран"}</Descriptions.Item>
          <Descriptions.Item label="Клиент">{selectedMainClient ? formatClientLabel(selectedMainClient) : "Не выбран"}</Descriptions.Item>
          <Descriptions.Item label="Стоимость за сутки">{formatPrice(selectedRoom?.daily_price)}</Descriptions.Item>
          <Descriptions.Item label="Статус">{createDraft.status}</Descriptions.Item>
        </Descriptions>
      </Space>
    </Card>
  );

  const createTabsItems = [
    { key: "1", label: "1. Номер", children: renderCreateBookingStep1() },
    { key: "2", label: "2. Клиент", children: renderCreateBookingStep2() },
    { key: "3", label: "3. Бронирование", children: renderCreateBookingStep3() },
  ];

  if (selectedKey === "bookingsAll") {
    return (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Card title="Все бронирования">
          <Space wrap style={{ marginBottom: 12 }}>
            <Select
              style={{ width: 220 }}
              value={bookingsListFilters.status}
              options={bookingStatuses}
              onChange={(value) =>
                setBookingsListFilters((prev) => ({
                  ...prev,
                  status: value,
                }))
              }
            />
            <Input
              style={{ width: 240 }}
              placeholder="Поиск по ФИО клиента"
              value={bookingsListFilters.clientFio}
              onChange={(event) =>
                setBookingsListFilters((prev) => ({
                  ...prev,
                  clientFio: event.target.value,
                }))
              }
            />
            <Input
              style={{ width: 200 }}
              placeholder="Поиск по городу"
              value={bookingsListFilters.clientCity}
              onChange={(event) =>
                setBookingsListFilters((prev) => ({
                  ...prev,
                  clientCity: event.target.value,
                }))
              }
            />
            <Select
              style={{ width: 180 }}
              value={bookingsListFilters.sortDate}
              options={[
                { value: "desc", label: "Дата: новые" },
                { value: "asc", label: "Дата: старые" },
              ]}
              onChange={(value) =>
                setBookingsListFilters((prev) => ({
                  ...prev,
                  sortDate: value,
                }))
              }
            />
          </Space>
          <Table
            rowKey="id"
            loading={loading}
            columns={allBookingsColumns}
            dataSource={filteredBookingsForList}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: 1100 }}
          />
        </Card>

        <Modal
          open={isEditModalOpen}
          title={editingBooking ? `Редактирование брони №${editingBooking.id}` : "Редактирование"}
          onCancel={() => {
            setIsEditModalOpen(false);
            setEditingBooking(null);
          }}
          footer={null}
          destroyOnClose
        >
          <Form form={editForm} layout="vertical" onFinish={handleUpdateBooking}>
            <Form.Item name="room_id" label="Номер" rules={[{ required: true }]}>
              <Select showSearch options={rooms.map((room) => ({ value: room.id, label: `? ${room.number}` }))} />
            </Form.Item>
            <Form.Item name="main_client_id" label="Основной клиент" rules={[{ required: true }]}>
              <Select showSearch options={clientOptions} optionFilterProp="searchText" />
            </Form.Item>
            <Space wrap style={{ width: "100%" }}>
              <Form.Item name="date_from" label="Дата заезда" rules={[{ required: true }]}>
                <DatePicker format="DD.MM.YYYY" />
              </Form.Item>
              <Form.Item name="date_to" label="Дата выезда" rules={[{ required: true }]}>
                <DatePicker format="DD.MM.YYYY" />
              </Form.Item>
              <Form.Item name="guest_count" label="Гостей" rules={[{ required: true }]}>
                <InputNumber min={1} />
              </Form.Item>
              <Form.Item name="status" label="Статус" rules={[{ required: true }]}>
                <Select options={BOOKING_STATUS_OPTIONS.map((value) => ({ value, label: value }))} />
              </Form.Item>
            </Space>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Сохранить
            </Button>
          </Form>
        </Modal>

        <Modal
          open={isQuickCheckinModalOpen}
          title={quickCheckinBooking ? `Заселить по брони №${quickCheckinBooking.id}` : "Заселить по брони"}
          onCancel={() => {
            setIsQuickCheckinModalOpen(false);
            setQuickCheckinBooking(null);
            checkinForm.resetFields();
          }}
          footer={null}
          destroyOnClose
        >
          <Form form={checkinForm} layout="vertical" onFinish={handleCheckinByBooking}>
            <Form.Item name="booking_id" label="Бронирование" rules={[{ required: true }]}>
              <Select showSearch options={checkinBookingOptions} optionFilterProp="searchText" />
            </Form.Item>
            <Form.Item name="check_in_date" label="Дата заезда" rules={[{ required: true }]}>
              <DatePicker format="DD.MM.YYYY" style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="planned_check_out_date" label="Плановая дата выезда">
              <DatePicker format="DD.MM.YYYY" style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="additional_client_ids" label="Дополнительные гости">
              <Select mode="multiple" showSearch options={clientOptions} optionFilterProp="searchText" />
            </Form.Item>
            <Form.Item name="comment" label="Комментарий">
              <Input.TextArea rows={3} />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Заселить
            </Button>
          </Form>
        </Modal>
      </Space>
    );
  }

  if (selectedKey === "bookingsCheckIn") {
    return (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Card title="Заселить по бронированию">
          <Form
            form={checkinForm}
            layout="vertical"
            initialValues={{
              check_in_date: dayjs(),
              additional_client_ids: [],
            }}
            onFinish={handleCheckinByBooking}
          >
            <Form.Item name="booking_id" label="Бронирование" rules={[{ required: true }]}>
              <Select
                showSearch
                placeholder="Выберите бронирование"
                options={checkinBookingOptions}
                optionFilterProp="searchText"
              />
            </Form.Item>
            <Space wrap style={{ width: "100%" }}>
              <Form.Item name="check_in_date" label="Дата заезда" rules={[{ required: true }]}>
                <DatePicker format="DD.MM.YYYY" />
              </Form.Item>
              <Form.Item name="planned_check_out_date" label="Плановая дата выезда">
                <DatePicker format="DD.MM.YYYY" />
              </Form.Item>
            </Space>
            <Form.Item name="additional_client_ids" label="Дополнительные гости">
              <Select
                mode="multiple"
                showSearch
                placeholder="Выберите дополнительных гостей"
                options={clientOptions}
                optionFilterProp="searchText"
              />
            </Form.Item>
            <Form.Item name="comment" label="Комментарий">
              <Input.TextArea rows={3} />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Заселить по брони
            </Button>
          </Form>
        </Card>

        {checkinResult ? (
          <Card>
            <Text>
              Создано заселение №{checkinResult.id}, номер №{checkinResult.room?.number}, основной гость:{" "}
              {formatClientLabel(checkinResult.main_guest)}
            </Text>
          </Card>
        ) : null}
      </Space>
    );
  }

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card>
        <div className="checkin-step-header">
          <Title level={3} style={{ marginBottom: 4 }}>
            Создать бронирование
          </Title>
        </div>

        <Tabs activeKey={createStep} onChange={setCreateStep} items={createTabsItems} />

        <div className="checkin-step-actions" style={{ marginTop: 12 }}>
          <Button
            onClick={() => setCreateStep((prev) => String(Math.max(1, Number(prev) - 1)))}
            disabled={createStep === "1"}
          >
            Назад
          </Button>
          {createStep === "3" ? (
            <Button type="primary" loading={submitting} onClick={handleCreateBooking}>
              Создать бронь
            </Button>
          ) : (
            <Button type="primary" onClick={() => setCreateStep((prev) => String(Math.min(3, Number(prev) + 1)))}>
              Далее
            </Button>
          )}
        </div>
      </Card>

      {createdBooking ? (
        <Card>
          <Text>
            Бронь №{createdBooking.id}, номер №{createdBooking.room?.number}, клиент:{" "}
            {formatClientLabel(createdBooking.main_client)}
          </Text>
        </Card>
      ) : null}

      <Modal
        open={isCreateClientModalOpen}
        title="Создать клиента"
        onCancel={() => {
          setIsCreateClientModalOpen(false);
          createClientForm.resetFields();
        }}
        footer={null}
        destroyOnClose
      >
        <Form form={createClientForm} layout="vertical" onFinish={handleCreateClient}>
          <Form.Item name="last_name" label="Фамилия" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="first_name" label="Имя" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="middle_name" label="Отчество">
            <Input />
          </Form.Item>
          <Form.Item name="passport_number" label="Паспорт" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="Телефон" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="city_id" label="Город" rules={[{ required: true }]}>
            <Select showSearch options={cities.map((city) => ({ value: city.id, label: city.name }))} />
          </Form.Item>

          <Button type="primary" htmlType="submit" loading={submitting}>
            Создать
          </Button>
        </Form>
      </Modal>
    </Space>
  );
}
