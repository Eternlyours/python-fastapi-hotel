import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import RoomMap from "../components/rooms/RoomMap.jsx";
import {
  createRoom,
  deleteRoom,
  getAvailability,
  getRooms,
  updateRoom,
  uploadRoomPhoto,
} from "../api/roomsApi.js";
import { getBookings } from "../api/bookingsApi.js";
import { getFloors } from "../api/floorsApi.js";
import { getRoomTypes } from "../api/roomTypesApi.js";
import { getAdditionalServices } from "../api/additionalServicesApi.js";
import { createRoomService, deleteRoomService, updateRoomService } from "../api/roomServicesApi.js";
import { getBookedRoomIdsForDate, getTodayIso } from "../utils/bookingUtils.js";
import { getStays } from "../api/staysApi.js";
import { buildRoomCard, toRoomStatus } from "../utils/roomMapUtils.js";
import {
  getRoomBookingsNextTwoMonths,
  getRoomStaysNextTwoMonths,
  mapBookingRows,
  mapStayRows,
} from "../utils/staysUtils.js";

const { Paragraph, Text, Title } = Typography;

function formatPrice(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function resolvePhotoUrl(url) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
  return `${apiBaseUrl}${url}`;
}

function statusTag(status) {
  if (status === "free") return { color: "green", text: "Свободен" };
  if (status === "partial") return { color: "gold", text: "Частично занят" };
  if (status === "occupied") return { color: "red", text: "Занято" };
  return { color: "default", text: "Не активен" };
}

export default function RoomsPage({ selectedKey, refreshToken, onNavigateSection }) {
  const [roomForm] = Form.useForm();
  const [equipmentForm] = Form.useForm();

  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [stays, setStays] = useState([]);
  const [floors, setFloors] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [additionalServices, setAdditionalServices] = useState([]);
  const [availability, setAvailability] = useState(null);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [selectedRoomServiceId, setSelectedRoomServiceId] = useState(null);

  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [isEquipmentModalOpen, setIsEquipmentModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [editingEquipment, setEditingEquipment] = useState(null);
  const [availabilityDate, setAvailabilityDate] = useState(dayjs());
  const [roomsTableFilters, setRoomsTableFilters] = useState({
    floorId: "all",
    roomTypeId: "all",
    status: "all",
    priceSort: "none",
  });

  const [roomPhotoFileList, setRoomPhotoFileList] = useState([]);

  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === selectedRoomId) ?? rooms[0] ?? null,
    [rooms, selectedRoomId]
  );

  const selectedRoomPhoto = useMemo(() => {
    if (!selectedRoom?.photos?.length) return null;
    const mainPhoto = selectedRoom.photos.find((photo) => photo.is_main) ?? selectedRoom.photos[0];
    return resolvePhotoUrl(mainPhoto?.url);
  }, [selectedRoom]);

  const selectedRoomService = useMemo(() => {
    if (!selectedRoom) return null;
    return selectedRoom.room_services?.find((item) => item.id === selectedRoomServiceId) ?? null;
  }, [selectedRoom, selectedRoomServiceId]);

  const availabilityByRoomId = useMemo(() => {
    const map = new Map();
    for (const item of availability?.rooms ?? []) {
      map.set(item.room.id, item);
    }
    return map;
  }, [availability]);

  const roomById = useMemo(() => {
    const map = new Map();
    for (const room of rooms) {
      map.set(room.id, room);
    }
    return map;
  }, [rooms]);

  const bookedRoomIdsToday = useMemo(
    () => getBookedRoomIdsForDate(bookings, getTodayIso()),
    [bookings]
  );

  const roomCards = useMemo(
    () =>
      rooms.map((room) =>
        buildRoomCard({
          room,
          availabilityItem: availabilityByRoomId.get(room.id),
          isBookedToday: bookedRoomIdsToday.has(room.id),
        })
      ),
    [rooms, availabilityByRoomId, bookedRoomIdsToday]
  );

  const filteredRoomsForTable = useMemo(() => {
    const filtered = rooms.filter((room) => {
      if (roomsTableFilters.floorId !== "all" && room.floor_id !== roomsTableFilters.floorId) return false;
      if (roomsTableFilters.roomTypeId !== "all" && room.room_type_id !== roomsTableFilters.roomTypeId) return false;
      if (roomsTableFilters.status !== "all") {
        const availabilityItem = availabilityByRoomId.get(room.id);
        const roomStatus = toRoomStatus(room, availabilityItem);
        if (roomStatus !== roomsTableFilters.status) return false;
      }
      return true;
    });

    if (roomsTableFilters.priceSort === "asc") {
      filtered.sort((a, b) => Number(a.daily_price) - Number(b.daily_price));
    } else if (roomsTableFilters.priceSort === "desc") {
      filtered.sort((a, b) => Number(b.daily_price) - Number(a.daily_price));
    }
    return filtered;
  }, [rooms, roomsTableFilters, availabilityByRoomId]);

  const selectedRoomCard = useMemo(
    () => roomCards.find((room) => room.id === selectedRoom?.id) ?? null,
    [roomCards, selectedRoom]
  );
  const selectedRoomUpcomingStays = useMemo(
    () => mapStayRows(getRoomStaysNextTwoMonths(stays, selectedRoom?.id)),
    [stays, selectedRoom]
  );
  const selectedRoomUpcomingBookings = useMemo(
    () => mapBookingRows(getRoomBookingsNextTwoMonths(bookings, selectedRoom?.id)),
    [bookings, selectedRoom]
  );

  const freeRoomsCount = availability?.free_rooms_count ?? 0;
  const totalFreePlaces = availability?.total_free_places ?? 0;

  useEffect(() => {
    const roomServices = selectedRoom?.room_services ?? [];
    if (!roomServices.length) {
      setSelectedRoomServiceId(null);
      return;
    }
    if (!roomServices.some((item) => item.id === selectedRoomServiceId)) {
      setSelectedRoomServiceId(roomServices[0].id);
    }
  }, [selectedRoom, selectedRoomServiceId]);

  useEffect(() => {
    let ignore = false;

    async function loadData() {
      setLoading(true);
      try {
        const [roomsData, bookingsData, staysData, floorsData, roomTypesData, servicesData] = await Promise.all([
          getRooms({ limit: 500, offset: 0 }),
          getBookings({ limit: 500, offset: 0 }),
          getStays({ limit: 500, offset: 0 }),
          getFloors({ limit: 500, offset: 0 }),
          getRoomTypes({ limit: 500, offset: 0 }),
          getAdditionalServices({ limit: 500, offset: 0 }),
        ]);

        if (!ignore) {
          setRooms(roomsData);
          setBookings(bookingsData);
          setStays(staysData);
          setFloors(floorsData);
          setRoomTypes(roomTypesData);
          setAdditionalServices(servicesData.filter((item) => item.is_active));
          setSelectedRoomId((currentId) => {
            if (roomsData.some((room) => room.id === currentId)) return currentId;
            return roomsData[0]?.id ?? null;
          });
        }
      } catch (error) {
        if (!ignore) {
          const detail = error?.response?.data?.detail || "Не удалось загрузить данные гостиницы";
          message.error(detail);
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadData();
    return () => {
      ignore = true;
    };
  }, [refreshToken]);

  useEffect(() => {
    let ignore = false;

    async function loadAvailability() {
      try {
        const data = await getAvailability(availabilityDate.format("YYYY-MM-DD"));
        if (!ignore) setAvailability(data);
      } catch {
        if (!ignore) setAvailability(null);
      }
    }

    loadAvailability();
    return () => {
      ignore = true;
    };
  }, [availabilityDate, refreshToken]);

  async function reloadRooms(nextRoomId = selectedRoomId) {
    const roomsData = await getRooms({ limit: 500, offset: 0 });
    setRooms(roomsData);
    setSelectedRoomId(
      roomsData.some((room) => room.id === nextRoomId) ? nextRoomId : roomsData[0]?.id ?? null
    );
  }

  async function reloadAvailability() {
    const data = await getAvailability(availabilityDate.format("YYYY-MM-DD"));
    setAvailability(data);
  }

  function openCreateRoomModal() {
    setEditingRoom(null);
    setRoomPhotoFileList([]);
    roomForm.resetFields();
    roomForm.setFieldsValue({ is_active: true, room_photo_description: "" });
    setIsRoomModalOpen(true);
  }

  function openEditRoomModal(room) {
    setEditingRoom(room);
    setRoomPhotoFileList([]);
    roomForm.resetFields();
    roomForm.setFieldsValue({
      number: room.number,
      floor_id: room.floor_id,
      room_type_id: room.room_type_id,
      capacity: room.capacity,
      daily_price: Number(room.daily_price),
      phone: room.phone,
      is_active: room.is_active,
      room_photo_description: "",
    });
    setIsRoomModalOpen(true);
  }

  function closeRoomModal() {
    setIsRoomModalOpen(false);
    setEditingRoom(null);
    setRoomPhotoFileList([]);
    roomForm.resetFields();
  }

  function openCreateEquipmentModal() {
    setEditingEquipment(null);
    equipmentForm.resetFields();
    equipmentForm.setFieldsValue({ quantity: 1 });
    setIsEquipmentModalOpen(true);
  }

  function openEditEquipmentModal(roomService) {
    setEditingEquipment(roomService);
    equipmentForm.resetFields();
    equipmentForm.setFieldsValue({
      service_id: roomService.service_id,
      quantity: roomService.quantity,
      comment: roomService.comment,
    });
    setIsEquipmentModalOpen(true);
  }

  function closeEquipmentModal() {
    setIsEquipmentModalOpen(false);
    setEditingEquipment(null);
    equipmentForm.resetFields();
  }

  async function handleDeleteRoom(roomId) {
    try {
      await deleteRoom(roomId);
      await reloadRooms(selectedRoomId === roomId ? null : selectedRoomId);
      await reloadAvailability();
      message.success("Номер удалён");
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось удалить номер";
      message.error(detail);
    }
  }

  async function handleRoomSubmit(values) {
    setSubmitting(true);
    try {
      const payload = {
        number: values.number?.trim(),
        floor_id: values.floor_id,
        room_type_id: values.room_type_id,
        capacity: values.capacity,
        daily_price: values.daily_price,
        phone: values.phone?.trim() || null,
        is_active: values.is_active ?? true,
      };

      let targetRoomId = null;
      if (editingRoom) {
        await updateRoom(editingRoom.id, payload);
        targetRoomId = editingRoom.id;
      } else {
        const created = await createRoom(payload);
        targetRoomId = created.id;
      }

      const photoFile = roomPhotoFileList?.[0]?.originFileObj;
      if (photoFile && targetRoomId) {
        await uploadRoomPhoto(targetRoomId, photoFile, {
          is_main: true,
          description: values.room_photo_description?.trim() || null,
        });
      }

      await reloadRooms(targetRoomId);
      await reloadAvailability();
      message.success(editingRoom ? "Номер обновлён" : "Номер создан");
      closeRoomModal();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось сохранить номер";
      message.error(detail);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEquipmentSubmit(values) {
    if (!selectedRoom) {
      message.warning("Сначала выберите номер");
      return;
    }

    setSubmitting(true);
    try {
      if (editingEquipment) {
        await updateRoomService(editingEquipment.id, {
          quantity: values.quantity,
          comment: values.comment?.trim() || null,
        });
        message.success("Оснащение обновлено");
      } else {
        await createRoomService({
          room_id: selectedRoom.id,
          service_id: values.service_id,
          quantity: values.quantity,
          comment: values.comment?.trim() || null,
        });
        message.success("Оснащение добавлено");
      }

      await reloadRooms(selectedRoom.id);
      await reloadAvailability();
      closeEquipmentModal();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось сохранить оснащение номера";
      message.error(detail);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteRoomService(roomServiceId) {
    try {
      await deleteRoomService(roomServiceId);
      await reloadRooms(selectedRoom?.id ?? null);
      await reloadAvailability();
      message.success("Доп. услуга удалена");
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось удалить доп. услугу";
      message.error(detail);
    }
  }

  const roomColumns = [
    {
      title: "Номер",
      dataIndex: "number",
      key: "number",
      width: 120,
      render: (value) => `№${value}`,
    },
    {
      title: "Этаж",
      key: "floor",
      width: 120,
      render: (_, record) => `${record.floor?.number ?? "—"} этаж`,
    },
    {
      title: "Тип",
      key: "room_type",
      render: (_, record) => record.room_type?.name ?? "—",
    },
    {
      title: "Цена",
      dataIndex: "daily_price",
      key: "daily_price",
      width: 150,
      render: (value) => formatPrice(value),
    },
    {
      title: "Статус",
      key: "status",
      width: 140,
      render: (_, record) => (
        <Tag color={record.is_active ? "green" : "default"}>
          {record.is_active ? "Активен" : "Не активен"}
        </Tag>
      ),
    },
    {
      title: "Действия",
      key: "actions",
      width: 260,
      render: (_, record) => (
        <Space size={8}>
          <Button
            size="small"
            type="primary"
            onClick={(event) => {
              event.stopPropagation();
              onNavigateSection?.("roomDetail", { roomId: record.id });
            }}
          >
            Перейти
          </Button>
          <Button size="small" onClick={() => openEditRoomModal(record)}>
            Изменить
          </Button>
          <Popconfirm
            title="Удалить номер?"
            description="Действие необратимо."
            okText="Удалить"
            cancelText="Отмена"
            onConfirm={() => handleDeleteRoom(record.id)}
          >
            <Button size="small" danger>
              Удалить
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const equipmentRoomColumns = [
    {
      title: "Номер",
      key: "number",
      width: 110,
      render: (_, record) => `№${record.number}`,
    },
    {
      title: "Этаж",
      key: "floor",
      width: 90,
      render: (_, record) => record.floor?.number ?? "—",
    },
    {
      title: "Тип номера",
      key: "room_type",
      width: 180,
      render: (_, record) => record.room_type?.name ?? "—",
    },
    {
      title: "Вместимость",
      key: "capacity",
      width: 130,
      render: (_, record) => record.capacity,
    },
    {
      title: "Оснащение",
      key: "equipment",
      render: (_, record) => {
        if (!record.room_services?.length) return <Text type="secondary">Не добавлено</Text>;
        return (
          <Space size={4} wrap>
            {record.room_services.slice(0, 4).map((item) => (
              <Tag key={item.id}>{item.service?.name ?? "Услуга"}</Tag>
            ))}
            {record.room_services.length > 4 ? <Tag>+{record.room_services.length - 4}</Tag> : null}
          </Space>
        );
      },
    },
    {
      title: "Статус",
      key: "status",
      width: 140,
      render: (_, record) => {
        const availabilityItem = availabilityByRoomId.get(record.id);
        const tag = statusTag(toRoomStatus(record, availabilityItem));
        return <Tag color={tag.color}>{tag.text}</Tag>;
      },
    },
  ];

  const rightEquipmentColumns = [
    {
      title: "Наименование",
      key: "service",
      render: (_, record) => record.service?.name ?? "—",
    },
    {
      title: "Количество",
      dataIndex: "quantity",
      key: "quantity",
      width: 130,
      render: (value) => `${value} шт.`,
    },
    {
      title: "Статус",
      key: "status",
      width: 140,
      render: (_, record) => (
        <Tag color={record.service?.is_active ? "green" : "default"}>
          {record.service?.is_active ? "В наличии" : "Отключено"}
        </Tag>
      ),
    },
  ];

  const availabilityColumns = [
    {
      title: "Номер",
      key: "room",
      render: (_, record) => `№${record.room.number}`,
    },
    {
      title: "Тип",
      key: "type",
      render: (_, record) =>
        roomById.get(record.room.id)?.room_type?.name ??
        roomTypes.find((item) => item.id === record.room.room_type_id)?.name ??
        "—",
    },
    {
      title: "Вместимость",
      dataIndex: "capacity",
      key: "capacity",
      width: 130,
    },
    {
      title: "Занято мест",
      dataIndex: "occupied_places",
      key: "occupied_places",
      width: 130,
    },
    {
      title: "Свободно мест",
      dataIndex: "free_places",
      key: "free_places",
      width: 150,
    },
    {
      title: "Статус",
      key: "status",
      width: 150,
      render: (_, record) => {
        const tag = statusTag(toRoomStatus(record.room, record));
        return <Tag color={tag.color}>{tag.text}</Tag>;
      },
    },
  ];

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

  const availableServiceOptions = useMemo(() => {
    const existingIds = new Set((selectedRoom?.room_services ?? []).map((item) => item.service_id));
    return additionalServices
      .filter((service) => !existingIds.has(service.id))
      .map((service) => ({
        value: service.id,
        label: `${service.name} • ${formatPrice(service.price)}`,
      }));
  }, [additionalServices, selectedRoom]);

  function renderRoomDetails(room = selectedRoom) {
    if (!room) {
      return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Номер не выбран" />;
    }

    return (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Descriptions column={1} size="small" bordered>
          <Descriptions.Item label="Номер">№{room.number}</Descriptions.Item>
          <Descriptions.Item label="Этаж">
            {room.floor?.number ? `${room.floor.number} этаж` : "Не указан"}
          </Descriptions.Item>
          <Descriptions.Item label="Тип номера">{room.room_type?.name ?? "Не указан"}</Descriptions.Item>
          <Descriptions.Item label="Вместимость">{room.capacity}</Descriptions.Item>
          <Descriptions.Item label="Цена за сутки">{formatPrice(room.daily_price)}</Descriptions.Item>
          <Descriptions.Item label="Телефон">{room.phone || "Не указан"}</Descriptions.Item>
          <Descriptions.Item label="Статус">
            <Tag color={room.is_active ? "green" : "default"}>
              {room.is_active ? "Активен" : "Не активен"}
            </Tag>
          </Descriptions.Item>
        </Descriptions>

        {selectedRoomPhoto ? (
          <img src={selectedRoomPhoto} alt={`Номер ${room.number}`} className="room-details-photo" />
        ) : (
          <Alert type="info" showIcon message="Фотография номера пока не загружена" />
        )}
      </Space>
    );
  }

  function renderRoomsSection() {
    return (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Card>
          <Space align="start" style={{ width: "100%", justifyContent: "space-between" }} wrap>
            <div>
              <Title level={3} style={{ marginBottom: 4 }}>
                Номера гостиницы
              </Title>
            </div>
            <Button type="primary" onClick={openCreateRoomModal}>
              Добавить номер
            </Button>
          </Space>
        </Card>

        <div className="catalog-layout hotel-layout">
          <Card className="catalog-main-card">
            <Space wrap style={{ marginBottom: 12 }}>
              <Select
                style={{ width: 180 }}
                value={roomsTableFilters.roomTypeId}
                options={[
                  { value: "all", label: "Все типы" },
                  ...roomTypes.map((item) => ({ value: item.id, label: item.name })),
                ]}
                onChange={(value) =>
                  setRoomsTableFilters((prev) => ({ ...prev, roomTypeId: value }))
                }
              />
              <Select
                style={{ width: 180 }}
                value={roomsTableFilters.floorId}
                options={[
                  { value: "all", label: "Все этажи" },
                  ...floors.map((item) => ({ value: item.id, label: `${item.number} этаж` })),
                ]}
                onChange={(value) =>
                  setRoomsTableFilters((prev) => ({ ...prev, floorId: value }))
                }
              />
              <Select
                style={{ width: 200 }}
                value={roomsTableFilters.status}
                options={[
                  { value: "all", label: "Все статусы" },
                  { value: "free", label: "Свободен" },
                  { value: "partial", label: "Частично занят" },
                  { value: "occupied", label: "Занят" },
                  { value: "inactive", label: "Не активен" },
                ]}
                onChange={(value) =>
                  setRoomsTableFilters((prev) => ({ ...prev, status: value }))
                }
              />
              <Select
                style={{ width: 190 }}
                value={roomsTableFilters.priceSort}
                options={[
                  { value: "none", label: "Цена: без сортировки" },
                  { value: "asc", label: "Цена: по возрастанию" },
                  { value: "desc", label: "Цена: по убыванию" },
                ]}
                onChange={(value) =>
                  setRoomsTableFilters((prev) => ({ ...prev, priceSort: value }))
                }
              />
            </Space>
            <Table
              rowKey="id"
              loading={loading}
              dataSource={filteredRoomsForTable}
              columns={roomColumns}
              pagination={{ pageSize: 10, showSizeChanger: false }}
              onRow={(record) => ({ onClick: () => setSelectedRoomId(record.id) })}
              rowClassName={(record) => (record.id === selectedRoom?.id ? "catalog-row-selected" : "")}
              scroll={{ x: 980 }}
            />
          </Card>

          <Card className="catalog-side-card" title="Карточка номера">
            {renderRoomDetails()}
          </Card>
        </div>

        {/* <Card title="Заселения и бронирования на ближайшие 2 месяца">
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
        </Card> */}
      </Space>
    );
  }

  function renderRoomEquipmentSection() {
    return (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Card>
          <Space align="start" style={{ width: "100%", justifyContent: "space-between" }} wrap>
            <div>
              <Title level={3} style={{ marginBottom: 4 }}>
                Оснащение номеров
              </Title>
            </div>
            <Button type="primary" onClick={openCreateEquipmentModal} disabled={!selectedRoom}>
              Добавить оснащение
            </Button>
          </Space>
        </Card>

        <div className="room-equipment-layout">
          <Card className="room-equipment-left-card">
            <Table
              rowKey="id"
              loading={loading}
              dataSource={rooms}
              columns={equipmentRoomColumns}
              scroll={{ x: 1000 }}
              rowSelection={{
                type: "radio",
                selectedRowKeys: selectedRoom ? [selectedRoom.id] : [],
                onChange: (keys) => setSelectedRoomId(keys[0] ?? null),
              }}
              onRow={(record) => ({ onClick: () => setSelectedRoomId(record.id) })}
              pagination={{ pageSize: 8, showSizeChanger: true, pageSizeOptions: ["8", "16", "24"] }}
            />
          </Card>

          <Card
            className="room-equipment-right-card"
            title={selectedRoom ? `Номер ${selectedRoom.number}` : "Оснащение номера"}
            extra={
              selectedRoom ? (
                <Tag color={statusTag(selectedRoomCard?.status ?? "inactive").color}>
                  {statusTag(selectedRoomCard?.status ?? "inactive").text}
                </Tag>
              ) : null
            }
          >
            {selectedRoom ? (
              <Space direction="vertical" size={16} style={{ width: "100%" }}>
                <Descriptions column={2} size="small">
                  <Descriptions.Item label="Этаж">
                    {selectedRoom.floor?.number ? `${selectedRoom.floor.number} этаж` : "—"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Цена за сутки">{formatPrice(selectedRoom.daily_price)}</Descriptions.Item>
                  <Descriptions.Item label="Тип номера">{selectedRoom.room_type?.name ?? "—"}</Descriptions.Item>
                  <Descriptions.Item label="Телефон в номере">{selectedRoom.phone || "—"}</Descriptions.Item>
                  <Descriptions.Item label="Вместимость">{selectedRoom.capacity} мест</Descriptions.Item>
                  <Descriptions.Item label="Доп. услуги">{selectedRoom.room_services?.length ?? 0}</Descriptions.Item>
                </Descriptions>

                <Space wrap>
                  <Button type="primary" onClick={openCreateEquipmentModal}>
                    Добавить
                  </Button>
                  <Button
                    onClick={() => selectedRoomService && openEditEquipmentModal(selectedRoomService)}
                    disabled={!selectedRoomService}
                  >
                    Редактировать
                  </Button>
                  <Popconfirm
                    title="Удалить доп. услугу?"
                    description="Позиция будет удалена из номера."
                    okText="Удалить"
                    cancelText="Отмена"
                    onConfirm={() =>
                      selectedRoomService ? handleDeleteRoomService(selectedRoomService.id) : Promise.resolve()
                    }
                    disabled={!selectedRoomService}
                  >
                    <Button danger disabled={!selectedRoomService}>
                      Удалить
                    </Button>
                  </Popconfirm>
                </Space>

                <Card size="small" title="Доп. услуги номера">
                  <Table
                    rowKey="id"
                    dataSource={selectedRoom.room_services ?? []}
                    columns={rightEquipmentColumns}
                    rowSelection={{
                      type: "radio",
                      selectedRowKeys: selectedRoomService ? [selectedRoomService.id] : [],
                      onChange: (keys) => setSelectedRoomServiceId(keys[0] ?? null),
                    }}
                    pagination={false}
                    locale={{ emptyText: "Доп. услуги пока не добавлены" }}
                  />
                </Card>
              </Space>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Сначала выберите номер слева" />
            )}
          </Card>
        </div>
      </Space>
    );
  }

  function renderRoomMapSection() {
    return (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Card>
          <Space align="start" style={{ width: "100%", justifyContent: "space-between" }} wrap>
            <div>
              <Title level={3} style={{ marginBottom: 4 }}>
                Карта номеров
              </Title>
              <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                Наглядная карта состояния номеров на выбранную дату.
              </Paragraph>
            </div>
            <DatePicker value={availabilityDate} format="DD.MM.YYYY" onChange={(value) => setAvailabilityDate(value ?? dayjs())} />
          </Space>
        </Card>

        <div className="catalog-layout hotel-layout">
          <Card className="catalog-main-card">
            <RoomMap
              rooms={roomCards}
              selectedRoomId={selectedRoom?.id}
              onSelectRoom={(roomCard) => setSelectedRoomId(roomCard.id)}
            />
          </Card>

          <Card className="catalog-side-card" title="Информация о номере">
            {selectedRoom ? (
              <Space direction="vertical" size={16} style={{ width: "100%" }}>
                {selectedRoomCard ? (
                  <Tag color={statusTag(selectedRoomCard.status).color}>
                    {statusTag(selectedRoomCard.status).text}
                  </Tag>
                ) : null}
                {renderRoomDetails(selectedRoom)}
              </Space>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Выберите номер на карте" />
            )}
          </Card>
        </div>
      </Space>
    );
  }

  function renderAvailabilitySection() {
    return (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Card>
          <Space align="start" style={{ width: "100%", justifyContent: "space-between" }} wrap>
            <div>
              <Title level={3} style={{ marginBottom: 4 }}>
                Свободные места
              </Title>
              <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                Сводка по свободным номерам и местам на выбранную дату.
              </Paragraph>
            </div>
            <DatePicker value={availabilityDate} format="DD.MM.YYYY" onChange={(value) => setAvailabilityDate(value ?? dayjs())} />
          </Space>
        </Card>

        <div className="hotel-stats-grid">
          <Card>
            <Title level={4} style={{ marginBottom: 6 }}>
              {freeRoomsCount}
            </Title>
            <Text type="secondary">Свободных номеров</Text>
          </Card>
          <Card>
            <Title level={4} style={{ marginBottom: 6 }}>
              {totalFreePlaces}
            </Title>
            <Text type="secondary">Свободных мест</Text>
          </Card>
          <Card>
            <Title level={4} style={{ marginBottom: 6 }}>
              {availability?.rooms?.length ?? 0}
            </Title>
            <Text type="secondary">Активных номеров в расчёте</Text>
          </Card>
        </div>

        <Card>
          <Table
            rowKey={(record) => record.room.id}
            loading={loading}
            dataSource={availability?.rooms ?? []}
            columns={availabilityColumns}
            pagination={{ pageSize: 12, showSizeChanger: false }}
            scroll={{ x: 900 }}
          />
        </Card>
      </Space>
    );
  }

  function renderCurrentSection() {
    if (selectedKey === "roomEquipment") return renderRoomEquipmentSection();
    return renderRoomsSection();
  }

  return (
    <>
      {renderCurrentSection()}

      <Modal
        title={editingRoom ? "Редактировать номер" : "Новый номер"}
        open={isRoomModalOpen}
        onCancel={closeRoomModal}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={roomForm} onFinish={handleRoomSubmit}>
          <Form.Item name="number" label="Номер комнаты" rules={[{ required: true, message: "Укажите номер комнаты" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="floor_id" label="Этаж" rules={[{ required: true, message: "Выберите этаж" }]}>
            <Select options={floors.map((floor) => ({ value: floor.id, label: `${floor.number} этаж` }))} />
          </Form.Item>
          <Form.Item name="room_type_id" label="Тип номера" rules={[{ required: true, message: "Выберите тип номера" }]}>
            <Select options={roomTypes.map((roomType) => ({ value: roomType.id, label: roomType.name }))} />
          </Form.Item>
          <Form.Item name="capacity" label="Вместимость" rules={[{ required: true, message: "Укажите вместимость" }]}>
            <InputNumber style={{ width: "100%" }} min={1} precision={0} />
          </Form.Item>
          <Form.Item name="daily_price" label="Стоимость за сутки" rules={[{ required: true, message: "Укажите стоимость" }]}>
            <InputNumber style={{ width: "100%" }} min={0} precision={2} />
          </Form.Item>
          <Form.Item name="phone" label="Телефон в номере">
            <Input />
          </Form.Item>
          <Form.Item name="is_active" label="Активен" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="room_photo" label="Фотография номера">
            <Upload
              beforeUpload={() => false}
              fileList={roomPhotoFileList}
              onChange={({ fileList }) => setRoomPhotoFileList(fileList)}
              maxCount={1}
              accept="image/*"
            >
              <Button>Выбрать фото</Button>
            </Upload>
          </Form.Item>
          <Form.Item name="room_photo_description" label="Описание фото">
            <Input placeholder="Например: основной вид номера" />
          </Form.Item>

          <Space style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button onClick={closeRoomModal}>Отмена</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              {editingRoom ? "Сохранить" : "Создать"}
            </Button>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={editingEquipment ? "Редактировать оснащение" : "Добавить оснащение"}
        open={isEquipmentModalOpen}
        onCancel={closeEquipmentModal}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={equipmentForm} onFinish={handleEquipmentSubmit}>
          <Form.Item
            name="service_id"
            label="Позиция оснащения"
            rules={[{ required: true, message: "Выберите оснащение" }]}
          >
            <Select
              disabled={Boolean(editingEquipment)}
              options={
                editingEquipment
                  ? [{ value: editingEquipment.service_id, label: editingEquipment.service?.name ?? "Текущая услуга" }]
                  : availableServiceOptions
              }
            />
          </Form.Item>
          <Form.Item name="quantity" label="Количество" rules={[{ required: true, message: "Укажите количество" }]}>
            <InputNumber style={{ width: "100%" }} min={1} precision={0} />
          </Form.Item>
          <Form.Item name="comment" label="Комментарий">
            <Input.TextArea rows={3} />
          </Form.Item>

          <Space style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button onClick={closeEquipmentModal}>Отмена</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              {editingEquipment ? "Сохранить" : "Добавить"}
            </Button>
          </Space>
        </Form>
      </Modal>
    </>
  );
}
