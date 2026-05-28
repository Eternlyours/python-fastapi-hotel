import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Form,
  Image,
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
import {
  deleteRoom,
  deleteRoomPhoto,
  getRoom,
  updateRoom,
  updateRoomPhoto,
  uploadRoomPhoto,
} from "../api/roomsApi.js";
import { getFloors } from "../api/floorsApi.js";
import { getRoomTypes } from "../api/roomTypesApi.js";
import { getAdditionalServices } from "../api/additionalServicesApi.js";
import {
  createRoomService,
  deleteRoomService,
  updateRoomService,
} from "../api/roomServicesApi.js";

const { Title, Text } = Typography;
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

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
  return `${API_BASE_URL}${url}`;
}

export default function RoomDetailPage({ selectedKey, navigationState, onNavigateSection }) {
  const [roomForm] = Form.useForm();
  const [equipmentForm] = Form.useForm();
  const [photoForm] = Form.useForm();

  const [roomId, setRoomId] = useState(null);
  const [room, setRoom] = useState(null);
  const [floors, setFloors] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [servicesCatalog, setServicesCatalog] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedRoomServiceId, setSelectedRoomServiceId] = useState(null);

  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [isEquipmentModalOpen, setIsEquipmentModalOpen] = useState(false);
  const [isPhotoEditModalOpen, setIsPhotoEditModalOpen] = useState(false);

  const [editingRoomService, setEditingRoomService] = useState(null);
  const [editingPhoto, setEditingPhoto] = useState(null);
  const [roomPhotoFileList, setRoomPhotoFileList] = useState([]);

  const selectedRoomService = useMemo(
    () => (room?.room_services ?? []).find((item) => item.id === selectedRoomServiceId) ?? null,
    [room, selectedRoomServiceId]
  );

  const roomPhotoItems = useMemo(
    () =>
      (room?.photos ?? []).map((photo) => ({
        ...photo,
        previewUrl: resolvePhotoUrl(photo.url),
      })),
    [room]
  );

  const equipmentRows = useMemo(
    () =>
      (room?.room_services ?? []).map((item) => ({
        key: item.id,
        id: item.id,
        service_id: item.service_id,
        name: item.service?.name ?? "—",
        quantity: item.quantity ?? 0,
        isPaid: Boolean(item.service?.is_paid),
        price: Number(item.service?.price ?? 0),
        total: Number(item.quantity ?? 0) * Number(item.service?.price ?? 0),
        comment: item.comment ?? "",
        active: Boolean(item.service?.is_active),
      })),
    [room]
  );

  const totalServicesCost = useMemo(
    () => equipmentRows.reduce((sum, item) => sum + item.total, 0),
    [equipmentRows]
  );

  const availableServiceOptions = useMemo(() => {
    const usedIds = new Set((room?.room_services ?? []).map((item) => item.service_id));
    return servicesCatalog
      .filter((service) => service.is_active && !usedIds.has(service.id))
      .map((service) => ({
        value: service.id,
        label: `${service.name} • ${formatPrice(service.price)}`,
      }));
  }, [servicesCatalog, room]);

  useEffect(() => {
    if (selectedKey !== "roomDetail") return;
    if (navigationState?.key !== "roomDetail") return;
    const nextRoomId = navigationState?.payload?.roomId;
    if (!nextRoomId) return;
    setRoomId(nextRoomId);
  }, [selectedKey, navigationState]);

  useEffect(() => {
    if (selectedKey !== "roomDetail" || !roomId) return;
    loadInitialData(roomId);
  }, [selectedKey, roomId]);

  useEffect(() => {
    const roomServices = room?.room_services ?? [];
    if (!roomServices.length) {
      setSelectedRoomServiceId(null);
      return;
    }
    if (!roomServices.some((item) => item.id === selectedRoomServiceId)) {
      setSelectedRoomServiceId(roomServices[0].id);
    }
  }, [room, selectedRoomServiceId]);

  async function loadInitialData(targetRoomId) {
    setLoading(true);
    try {
      const [roomData, floorsData, roomTypesData, servicesData] = await Promise.all([
        getRoom(targetRoomId),
        getFloors({ limit: 500, offset: 0 }),
        getRoomTypes({ limit: 500, offset: 0 }),
        getAdditionalServices({ limit: 500, offset: 0 }),
      ]);
      setRoom(roomData);
      setFloors(floorsData);
      setRoomTypes(roomTypesData);
      setServicesCatalog(servicesData);
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось загрузить данные номера";
      message.error(detail);
      setRoom(null);
    } finally {
      setLoading(false);
    }
  }

  async function reloadRoom() {
    if (!roomId) return;
    const data = await getRoom(roomId);
    setRoom(data);
  }

  function openRoomEditModal() {
    if (!room) return;
    roomForm.setFieldsValue({
      number: room.number,
      floor_id: room.floor_id,
      room_type_id: room.room_type_id,
      capacity: room.capacity,
      daily_price: Number(room.daily_price),
      phone: room.phone ?? "",
      is_active: room.is_active,
      room_photo_description: "",
    });
    setRoomPhotoFileList([]);
    setIsRoomModalOpen(true);
  }

  function closeRoomEditModal() {
    setIsRoomModalOpen(false);
    setRoomPhotoFileList([]);
    roomForm.resetFields();
  }

  async function handleRoomSave(values) {
    if (!room) return;
    setSaving(true);
    try {
      await updateRoom(room.id, {
        number: values.number?.trim(),
        floor_id: values.floor_id,
        room_type_id: values.room_type_id,
        capacity: values.capacity,
        daily_price: values.daily_price,
        phone: values.phone?.trim() || null,
        is_active: values.is_active ?? true,
      });

      const photoFile = roomPhotoFileList?.[0]?.originFileObj;
      if (photoFile) {
        await uploadRoomPhoto(room.id, photoFile, {
          is_main: true,
          description: values.room_photo_description?.trim() || null,
        });
      }

      await reloadRoom();
      message.success("Данные номера обновлены");
      closeRoomEditModal();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось обновить номер";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  function openAddEquipmentModal() {
    equipmentForm.resetFields();
    equipmentForm.setFieldsValue({ quantity: 1 });
    setEditingRoomService(null);
    setIsEquipmentModalOpen(true);
  }

  function openEditEquipmentModal(item) {
    setEditingRoomService(item);
    equipmentForm.resetFields();
    equipmentForm.setFieldsValue({
      service_id: item.service_id,
      quantity: item.quantity,
      comment: item.comment ?? "",
    });
    setIsEquipmentModalOpen(true);
  }

  function closeEquipmentModal() {
    setIsEquipmentModalOpen(false);
    setEditingRoomService(null);
    equipmentForm.resetFields();
  }

  async function handleEquipmentSave(values) {
    if (!room) return;
    setSaving(true);
    try {
      if (editingRoomService) {
        await updateRoomService(editingRoomService.id, {
          quantity: values.quantity,
          comment: values.comment?.trim() || null,
        });
      } else {
        await createRoomService({
          room_id: room.id,
          service_id: values.service_id,
          quantity: values.quantity,
          comment: values.comment?.trim() || null,
        });
      }
      await reloadRoom();
      message.success(editingRoomService ? "Доп. услуга обновлена" : "Доп. услуга добавлена");
      closeEquipmentModal();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось сохранить доп. услугу";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEquipment(roomServiceId) {
    setSaving(true);
    try {
      await deleteRoomService(roomServiceId);
      await reloadRoom();
      message.success("Доп. услуга удалена");
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось удалить доп. услугу";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRoom() {
    if (!room) return;
    setSaving(true);
    try {
      await deleteRoom(room.id);
      message.success("Номер удален");
      onNavigateSection?.("rooms");
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось удалить номер";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  async function handleSetMainPhoto(photo) {
    if (!room) return;
    setSaving(true);
    try {
      await updateRoomPhoto(room.id, photo.id, {
        is_main: true,
        description: photo.description ?? null,
      });
      await reloadRoom();
      message.success("Главное фото обновлено");
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось обновить фото";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  function openEditPhotoModal(photo) {
    setEditingPhoto(photo);
    photoForm.setFieldsValue({
      description: photo.description ?? "",
      is_main: photo.is_main,
    });
    setIsPhotoEditModalOpen(true);
  }

  function closeEditPhotoModal() {
    setEditingPhoto(null);
    setIsPhotoEditModalOpen(false);
    photoForm.resetFields();
  }

  async function handlePhotoUpdate(values) {
    if (!room || !editingPhoto) return;
    setSaving(true);
    try {
      await updateRoomPhoto(room.id, editingPhoto.id, {
        description: values.description?.trim() || null,
        is_main: values.is_main ?? false,
      });
      await reloadRoom();
      message.success("Фото обновлено");
      closeEditPhotoModal();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось обновить фото";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePhoto(photo) {
    if (!room) return;
    setSaving(true);
    try {
      await deleteRoomPhoto(room.id, photo.id);
      await reloadRoom();
      message.success("Фото удалено");
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось удалить фото";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  if (selectedKey !== "roomDetail") return null;

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card>
        <Space style={{ width: "100%", justifyContent: "space-between" }} wrap>
          <div>
            <Title level={3} style={{ marginBottom: 4 }}>
              Детали номера
            </Title>          
          </div>
          <Space>
            <Button onClick={() => onNavigateSection?.("rooms")}>Назад к списку</Button>
            <Button type="primary" onClick={openRoomEditModal} disabled={!room}>
              Редактировать номер
            </Button>
            <Popconfirm
              title="Удалить номер?"
              description="Действие необратимо."
              okText="Удалить"
              cancelText="Отмена"
              onConfirm={handleDeleteRoom}
            >
              <Button danger disabled={!room}>
                Удалить номер
              </Button>
            </Popconfirm>
          </Space>
        </Space>
      </Card>

      {!room ? (
        <Alert
          type="info"
          showIcon
          message="Номер не выбран"
          description="Откройте страницу через список «Номера» и нажмите кнопку «Перейти»."
        />
      ) : (
        <>
          <Card title="Основная информация о номере" loading={loading}>
            <Descriptions column={2} size="small">
              <Descriptions.Item label="ID">{room.id}</Descriptions.Item>
              <Descriptions.Item label="Статус">
                <Tag color={room.is_active ? "green" : "default"}>
                  {room.is_active ? "Активен" : "Не активен"}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Номер">№{room.number}</Descriptions.Item>
              <Descriptions.Item label="Этаж">{room.floor?.number ? `${room.floor.number} этаж` : "—"}</Descriptions.Item>
              <Descriptions.Item label="Тип номера">{room.room_type?.name ?? "—"}</Descriptions.Item>
              <Descriptions.Item label="Вместимость">{room.capacity ?? "—"}</Descriptions.Item>
              <Descriptions.Item label="Цена за сутки">{formatPrice(room.daily_price)}</Descriptions.Item>
              <Descriptions.Item label="Телефон">{room.phone || "—"}</Descriptions.Item>
            </Descriptions>
          </Card>

          <Card
            title="Фотографии номера"
            loading={loading}
            // extra={
            //   <Text type="secondary">
            //     Нажмите «Редактировать» для описания, «Сделать главным» — для основной фотографии
            //   </Text>
            // }
          >
            {roomPhotoItems.length ? (
              <Image.PreviewGroup>
                <Space wrap size={16}>
                  {roomPhotoItems.map((photo) => (
                    <Card key={photo.id} size="small" bodyStyle={{ padding: 10 }} style={{ width: 220 }}>
                      <Image
                        src={photo.previewUrl}
                        alt={photo.description || `room-${room.number}`}
                        width={198}
                        height={130}
                        style={{ objectFit: "cover", borderRadius: 8 }}
                      />
                      <div style={{ marginTop: 8 }}>
                        {photo.is_main ? <Tag color="blue">Главное фото</Tag> : null}
                        <div style={{ marginTop: 6 }}>
                          <Text type="secondary">{photo.description || "Без описания"}</Text>
                        </div>
                        <Space style={{ marginTop: 8 }} wrap>
                          <Button size="small" onClick={() => openEditPhotoModal(photo)}>
                            Редактировать
                          </Button>
                          {!photo.is_main ? (
                            <Button size="small" onClick={() => handleSetMainPhoto(photo)}>
                              Сделать главным
                            </Button>
                          ) : null}
                          <Popconfirm
                            title="Удалить фото?"
                            okText="Удалить"
                            cancelText="Отмена"
                            onConfirm={() => handleDeletePhoto(photo)}
                          >
                            <Button size="small" danger>
                              Удалить
                            </Button>
                          </Popconfirm>
                        </Space>
                      </div>
                    </Card>
                  ))}
                </Space>
              </Image.PreviewGroup>
            ) : (
              <Alert type="info" showIcon message="Фотографии номера не загружены" />
            )}
          </Card>

          <Card
            title="Оснащение номера"
            loading={loading}
            extra={
              <Space>
                <Button type="primary" onClick={openAddEquipmentModal}>
                  Добавить доп. услугу
                </Button>
                <Button
                  onClick={() => selectedRoomService && openEditEquipmentModal(selectedRoomService)}
                  disabled={!selectedRoomService}
                >
                  Изменить доп. услугу
                </Button>
                <Popconfirm
                  title="Удалить оснащение?"
                  okText="Удалить"
                  cancelText="Отмена"
                  onConfirm={() =>
                    selectedRoomService
                      ? handleDeleteEquipment(selectedRoomService.id)
                      : Promise.resolve()
                  }
                  disabled={!selectedRoomService}
                >
                  <Button danger disabled={!selectedRoomService}>
                    Удалить оснащение
                  </Button>
                </Popconfirm>
              </Space>
            }
          >
            <Table
              rowKey="key"
              dataSource={equipmentRows}
              pagination={false}
              scroll={{ x: 900 }}
              rowSelection={{
                type: "radio",
                selectedRowKeys: selectedRoomService ? [selectedRoomService.id] : [],
                onChange: (keys) => setSelectedRoomServiceId(keys[0] ?? null),
              }}
              columns={[
                { title: "Оснащение", dataIndex: "name", key: "name" },
                { title: "Кол-во", dataIndex: "quantity", key: "quantity", width: 100 },
                {
                  title: "Тип",
                  dataIndex: "isPaid",
                  key: "isPaid",
                  width: 120,
                  render: (value) =>
                    value ? <Tag color="gold">Платная</Tag> : <Tag color="green">Бесплатная</Tag>,
                },
                {
                  title: "Статус",
                  dataIndex: "active",
                  key: "active",
                  width: 140,
                  render: (value) => (value ? <Tag color="green">Активно</Tag> : <Tag>Отключено</Tag>),
                },
                {
                  title: "Цена",
                  dataIndex: "price",
                  key: "price",
                  width: 130,
                  render: (value) => formatPrice(value),
                },
                {
                  title: "Сумма",
                  dataIndex: "total",
                  key: "total",
                  width: 130,
                  render: (value) => formatPrice(value),
                },
                { title: "Комментарий", dataIndex: "comment", key: "comment", render: (value) => value || "—" },
              ]}
              locale={{ emptyText: "Оснащение не добавлено" }}
            />
            <div style={{ marginTop: 12 }}>
              <Text strong>Сумма оснащения: {formatPrice(totalServicesCost)}</Text>
            </div>
          </Card>
        </>
      )}

      <Modal
        title="Редактировать номер"
        open={isRoomModalOpen}
        onCancel={closeRoomEditModal}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={roomForm} onFinish={handleRoomSave}>
          <Form.Item name="number" label="Номер комнаты" rules={[{ required: true, message: "Укажите номер" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="floor_id" label="Этаж" rules={[{ required: true, message: "Выберите этаж" }]}>
            <Select options={floors.map((item) => ({ value: item.id, label: `${item.number} этаж` }))} />
          </Form.Item>
          <Form.Item name="room_type_id" label="Тип номера" rules={[{ required: true, message: "Выберите тип номера" }]}>
            <Select options={roomTypes.map((item) => ({ value: item.id, label: item.name }))} />
          </Form.Item>
          <Form.Item name="capacity" label="Вместимость" rules={[{ required: true, message: "Укажите вместимость" }]}>
            <InputNumber style={{ width: "100%" }} min={1} precision={0} />
          </Form.Item>
          <Form.Item name="daily_price" label="Цена за сутки" rules={[{ required: true, message: "Укажите цену" }]}>
            <InputNumber style={{ width: "100%" }} min={0} precision={2} />
          </Form.Item>
          <Form.Item name="phone" label="Телефон в номере">
            <Input />
          </Form.Item>
          <Form.Item name="is_active" label="Активен" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="room_photo" label="Добавить новое фото номера">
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
          <Form.Item name="room_photo_description" label="Описание нового фото">
            <Input  />
          </Form.Item>

          <Space style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button onClick={closeRoomEditModal}>Отмена</Button>
            <Button type="primary" htmlType="submit" loading={saving}>
              Сохранить
            </Button>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={editingRoomService ? "Редактировать оснащение" : "Добавить оснащение"}
        open={isEquipmentModalOpen}
        onCancel={closeEquipmentModal}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={equipmentForm} onFinish={handleEquipmentSave}>
          <Form.Item
            name="service_id"
            label="Позиция оснащения"
            rules={[{ required: true, message: "Выберите оснащение" }]}
          >
            <Select
              disabled={Boolean(editingRoomService)}
              options={
                editingRoomService
                  ? [{ value: editingRoomService.service_id, label: editingRoomService.name }]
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
            <Button type="primary" htmlType="submit" loading={saving}>
              Сохранить
            </Button>
          </Space>
        </Form>
      </Modal>

      <Modal
        title="Редактировать фото"
        open={isPhotoEditModalOpen}
        onCancel={closeEditPhotoModal}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={photoForm} onFinish={handlePhotoUpdate}>
          <Form.Item name="description" label="Описание фото">
            <Input />
          </Form.Item>
          <Form.Item name="is_main" label="Главное фото" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Space style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button onClick={closeEditPhotoModal}>Отмена</Button>
            <Button type="primary" htmlType="submit" loading={saving}>
              Сохранить
            </Button>
          </Space>
        </Form>
      </Modal>
    </Space>
  );
}

