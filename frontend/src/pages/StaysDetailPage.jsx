import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Image,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import {
  addStayGuest,
  deleteStayGuest,
  getStay,
  updateStay,
  updateStayGuest,
} from "../api/staysApi.js";
import { getClients } from "../api/clientsApi.js";
import { getAdditionalServices } from "../api/additionalServicesApi.js";
import {
  createRoomService,
  deleteRoomService,
  updateRoomService,
} from "../api/roomServicesApi.js";

const { Title, Text } = Typography;
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const STAY_STATUS_OPTIONS = [
  { value: "Проживает", label: "Проживает" },
  { value: "Выселен", label: "Выселен" },
  { value: "Отменено", label: "Отменено" },
];

const GUEST_TYPE_OPTIONS = [
  { value: "Основной гость", label: "Основной гость" },
  { value: "Дополнительный гость", label: "Дополнительный гость" },
];

function fullName(person) {
  if (!person) return "Не указано";
  return [person.last_name, person.first_name, person.middle_name].filter(Boolean).join(" ");
}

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

export default function StaysDetailPage({ selectedKey, navigationState, onNavigateSection }) {
  const [stayForm] = Form.useForm();
  const [guestForm] = Form.useForm();
  const [equipmentForm] = Form.useForm();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stayId, setStayId] = useState(null);
  const [stay, setStay] = useState(null);
  const [clients, setClients] = useState([]);
  const [servicesCatalog, setServicesCatalog] = useState([]);
  const [selectedRoomServiceId, setSelectedRoomServiceId] = useState(null);

  const [isStayModalOpen, setIsStayModalOpen] = useState(false);
  const [isGuestModalOpen, setIsGuestModalOpen] = useState(false);
  const [isEquipmentModalOpen, setIsEquipmentModalOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState(null);
  const [editingRoomService, setEditingRoomService] = useState(null);

  const selectedRoomService = useMemo(
    () => (stay?.room?.room_services ?? []).find((item) => item.id === selectedRoomServiceId) ?? null,
    [stay, selectedRoomServiceId]
  );

  const roomMainPhotoUrl = useMemo(() => {
    const photos = stay?.room?.photos ?? [];
    if (!photos.length) return null;
    const mainPhoto = photos.find((item) => item.is_main) ?? photos[0];
    return resolvePhotoUrl(mainPhoto.url);
  }, [stay]);

  const servicesRows = useMemo(
    () =>
      (stay?.room?.room_services ?? []).map((item) => ({
        key: item.id,
        id: item.id,
        service_id: item.service_id,
        name: item.service?.name ?? "—",
        quantity: item.quantity,
        price: Number(item.service?.price ?? 0),
        total: Number(item.quantity ?? 0) * Number(item.service?.price ?? 0),
        isPaid: item.service?.is_paid,
        comment: item.comment ?? "",
      })),
    [stay]
  );

  const guestsRows = useMemo(
    () =>
      (stay?.guests ?? []).map((item) => {
        const photo =
          item.client?.person?.photos?.find((p) => p.is_main) ?? item.client?.person?.photos?.[0];
        return {
          key: item.id,
          id: item.id,
          client_id: item.client_id,
          guest_type: item.guest_type,
          full_name: fullName(item.client?.person),
          city: item.client?.city?.name ?? "—",
          passport: item.client?.person?.passport_number ?? "—",
          phone: item.client?.person?.phone ?? "—",
          photo_url: photo ? resolvePhotoUrl(photo.url) : null,
        };
      }),
    [stay]
  );

  const totalServices = useMemo(
    () => servicesRows.reduce((sum, item) => sum + item.total, 0),
    [servicesRows]
  );

  const estimatedNights = useMemo(() => {
    if (!stay?.check_in_date || !stay?.planned_check_out_date) return 1;
    const from = new Date(stay.check_in_date);
    const to = new Date(stay.planned_check_out_date);
    const ms = to.getTime() - from.getTime();
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    return days > 0 ? days : 1;
  }, [stay]);

  const estimatedTotal = useMemo(() => {
    if (!stay) return 0;
    return Number(stay.price_per_day ?? 0) * estimatedNights + totalServices;
  }, [stay, estimatedNights, totalServices]);

  const clientOptions = useMemo(
    () =>
      clients.map((client) => ({
        value: client.id,
        label: `${fullName(client.person)}${client.city?.name ? `, ${client.city.name}` : ""}`,
      })),
    [clients]
  );

  const availableServiceOptions = useMemo(() => {
    const usedIds = new Set((stay?.room?.room_services ?? []).map((item) => item.service_id));
    return servicesCatalog
      .filter((service) => service.is_active && !usedIds.has(service.id))
      .map((service) => ({
        value: service.id,
        label: `${service.name} • ${formatPrice(service.price)}`,
      }));
  }, [servicesCatalog, stay]);

  useEffect(() => {
    if (selectedKey !== "staysDetail") return;
    if (navigationState?.key !== "staysDetail") return;
    const nextStayId = navigationState?.payload?.stayId;
    if (!nextStayId) return;
    setStayId(nextStayId);
  }, [selectedKey, navigationState]);

  useEffect(() => {
    if (selectedKey !== "staysDetail" || !stayId) return;
    loadInitialData(stayId);
  }, [selectedKey, stayId]);

  useEffect(() => {
    const roomServices = stay?.room?.room_services ?? [];
    if (!roomServices.length) {
      setSelectedRoomServiceId(null);
      return;
    }
    if (!roomServices.some((item) => item.id === selectedRoomServiceId)) {
      setSelectedRoomServiceId(roomServices[0].id);
    }
  }, [stay, selectedRoomServiceId]);

  async function loadInitialData(targetStayId) {
    setLoading(true);
    try {
      const [stayData, clientsData, servicesData] = await Promise.all([
        getStay(targetStayId),
        getClients({ limit: 500, offset: 0 }),
        getAdditionalServices({ limit: 500, offset: 0 }),
      ]);
      setStay(stayData);
      setClients(clientsData);
      setServicesCatalog(servicesData);
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось загрузить данные проживания";
      message.error(detail);
      setStay(null);
    } finally {
      setLoading(false);
    }
  }

  async function reloadStay() {
    if (!stayId) return;
    const data = await getStay(stayId);
    setStay(data);
  }

  function openStayEditModal() {
    if (!stay) return;
    stayForm.setFieldsValue({
      check_in_date: stay.check_in_date ? dayjs(stay.check_in_date) : null,
      planned_check_out_date: stay.planned_check_out_date ? dayjs(stay.planned_check_out_date) : null,
      actual_check_out_date: stay.actual_check_out_date ? dayjs(stay.actual_check_out_date) : null,
      status: stay.status,
      comment: stay.comment ?? "",
      price_per_day: Number(stay.price_per_day ?? 0),
    });
    setIsStayModalOpen(true);
  }

  function closeStayEditModal() {
    setIsStayModalOpen(false);
    stayForm.resetFields();
  }

  async function handleStaySave(values) {
    if (!stay) return;
    const payload = {
      check_in_date: values.check_in_date?.format("YYYY-MM-DD"),
      planned_check_out_date: values.planned_check_out_date
        ? values.planned_check_out_date.format("YYYY-MM-DD")
        : null,
      status: values.status,
      comment: values.comment?.trim() || null,
      price_per_day: values.price_per_day,
    };
    if (values.status === "Выселен") {
      if (values.actual_check_out_date) {
        payload.actual_check_out_date = values.actual_check_out_date.format("YYYY-MM-DD");
      }
    }
    setSaving(true);
    try {
      await updateStay(stay.id, payload);
      await reloadStay();
      message.success("Проживание обновлено");
      closeStayEditModal();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось обновить проживание";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  function openAddGuestModal() {
    guestForm.resetFields();
    guestForm.setFieldsValue({ guest_type: "Дополнительный гость" });
    setEditingGuest(null);
    setIsGuestModalOpen(true);
  }

  function openEditGuestModal(guestRow) {
    setEditingGuest(guestRow);
    guestForm.resetFields();
    guestForm.setFieldsValue({
      client_id: guestRow.client_id,
      guest_type: guestRow.guest_type,
    });
    setIsGuestModalOpen(true);
  }

  function closeGuestModal() {
    setIsGuestModalOpen(false);
    setEditingGuest(null);
    guestForm.resetFields();
  }

  async function handleGuestSave(values) {
    if (!stay) return;
    setSaving(true);
    try {
      if (editingGuest) {
        await updateStayGuest(stay.id, editingGuest.id, {
          guest_type: values.guest_type,
        });
        message.success("Гость проживания обновлен");
      } else {
        await addStayGuest(stay.id, {
          client_id: values.client_id,
          guest_type: values.guest_type,
        });
        message.success("Гость добавлен в проживание");
      }
      await reloadStay();
      closeGuestModal();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось сохранить гостя";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteGuest(stayGuestId) {
    if (!stay) return;
    setSaving(true);
    try {
      await deleteStayGuest(stay.id, stayGuestId);
      await reloadStay();
      message.success("Гость удален из проживания");
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось удалить гостя";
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
    if (!stay?.room?.id) return;
    setSaving(true);
    try {
      if (editingRoomService) {
        await updateRoomService(editingRoomService.id, {
          quantity: values.quantity,
          comment: values.comment?.trim() || null,
        });
        message.success("Оснащение обновлено");
      } else {
        await createRoomService({
          room_id: stay.room.id,
          service_id: values.service_id,
          quantity: values.quantity,
          comment: values.comment?.trim() || null,
        });
        message.success("Оснащение добавлено");
      }
      await reloadStay();
      closeEquipmentModal();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось сохранить оснащение";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEquipment(roomServiceId) {
    setSaving(true);
    try {
      await deleteRoomService(roomServiceId);
      await reloadStay();
      message.success("Оснащение удалено");
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось удалить оснащение";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  }

  if (selectedKey !== "staysDetail") return null;

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card>
        <Space style={{ width: "100%", justifyContent: "space-between" }} wrap>
          <div>
            <Title level={3} style={{ marginBottom: 4 }}>
              Детали проживания
            </Title>
          </div>
          <Space>
            <Button onClick={() => onNavigateSection?.("staysAll")}>Назад к списку</Button>
            <Button type="primary" onClick={openStayEditModal} disabled={!stay}>
              Редактировать проживание
            </Button>
          </Space>
        </Space>
      </Card>

      {!stay ? (
        <Alert
          type="info"
          showIcon
          message="Проживание не выбрано"
          description="Откройте страницу через список «Все проживания»."
        />
      ) : (
        <>
          <Card title="Основная информация о проживании" loading={loading}>
            <Descriptions column={2} size="small">
              <Descriptions.Item label="ID проживания">{stay.id}</Descriptions.Item>
              <Descriptions.Item label="Статус">{stay.status}</Descriptions.Item>
              <Descriptions.Item label="Номер">{stay.room?.number ?? "—"}</Descriptions.Item>
              <Descriptions.Item label="Тип номера">{stay.room?.room_type?.name ?? "—"}</Descriptions.Item>
              <Descriptions.Item label="Этаж">
                {stay.room?.floor?.number ? `${stay.room.floor.number} этаж` : "—"}
              </Descriptions.Item>
              <Descriptions.Item label="Телефон в номере">{stay.room?.phone || "—"}</Descriptions.Item>
              <Descriptions.Item label="Заезд">{stay.check_in_date}</Descriptions.Item>
              <Descriptions.Item label="Плановый выезд">{stay.planned_check_out_date ?? "—"}</Descriptions.Item>
              <Descriptions.Item label="Фактический выезд">{stay.actual_check_out_date ?? "—"}</Descriptions.Item>
              <Descriptions.Item label="Бронирование">
                {stay.booking?.id ? `#${stay.booking.id}` : "Без бронирования"}
              </Descriptions.Item>
              <Descriptions.Item label="Цена за сутки">{formatPrice(stay.price_per_day)}</Descriptions.Item>
              <Descriptions.Item label="Комментарий">{stay.comment || "—"}</Descriptions.Item>
              <Descriptions.Item label="Оценочная стоимость">{formatPrice(estimatedTotal)}</Descriptions.Item>
            </Descriptions>
          </Card>

          <Card title="Фотография номера" loading={loading}>
            {roomMainPhotoUrl ? (
              <Image
                src={roomMainPhotoUrl}
                alt={`Номер ${stay.room?.number ?? ""}`}
                style={{ maxHeight: 260, objectFit: "cover", borderRadius: 10 }}
              />
            ) : (
              <Alert type="info" showIcon message="Фотография номера не загружена" />
            )}
          </Card>

          <Card
            title="Доп. услуги номера"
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
                    Удалить доп. услугу 
                  </Button>
                </Popconfirm>
              </Space>
            }
          >
            <Table
              rowKey="key"
              dataSource={servicesRows}
              pagination={false}
              rowSelection={{
                type: "radio",
                selectedRowKeys: selectedRoomService ? [selectedRoomService.id] : [],
                onChange: (keys) => setSelectedRoomServiceId(keys[0] ?? null),
              }}
              scroll={{ x: 820 }}
              columns={[
                { title: "Услуга", dataIndex: "name", key: "name" },
                { title: "Кол-во", dataIndex: "quantity", key: "quantity", width: 100 },
                {
                  title: "Тип",
                  dataIndex: "isPaid",
                  key: "isPaid",
                  width: 130,
                  render: (value) =>
                    value ? <Tag color="gold">Платная</Tag> : <Tag color="green">Бесплатная</Tag>,
                },
                {
                  title: "Цена",
                  dataIndex: "price",
                  key: "price",
                  width: 140,
                  render: (value) => formatPrice(value),
                },
                {
                  title: "Сумма",
                  dataIndex: "total",
                  key: "total",
                  width: 140,
                  render: (value) => formatPrice(value),
                },
                {
                  title: "Комментарий",
                  dataIndex: "comment",
                  key: "comment",
                  render: (value) => value || "—",
                },
              ]}
              locale={{ emptyText: "Оснащение не указано" }}
            />
            <div style={{ marginTop: 12 }}>
              <Text strong>Сумма по оснащению: {formatPrice(totalServices)}</Text>
            </div>
          </Card>

          <Card
            title="Гости проживания"
            loading={loading}
            extra={
              <Button type="primary" onClick={openAddGuestModal}>
                Добавить гостя
              </Button>
            }
          >
            <Table
              rowKey="key"
              dataSource={guestsRows}
              pagination={false}
              scroll={{ x: 1080 }}
              columns={[
                {
                  title: "Фото",
                  dataIndex: "photo_url",
                  key: "photo",
                  width: 100,
                  render: (value) =>
                    value ? (
                      <Image src={value} alt="guest" width={54} height={54} style={{ objectFit: "cover", borderRadius: 8 }} />
                    ) : (
                      "—"
                    ),
                },
                { title: "Роль", dataIndex: "guest_type", key: "guest_type", width: 170 },
                { title: "ФИО", dataIndex: "full_name", key: "full_name" },
                { title: "Город", dataIndex: "city", key: "city", width: 160 },
                { title: "Паспорт", dataIndex: "passport", key: "passport", width: 180 },
                { title: "Телефон", dataIndex: "phone", key: "phone", width: 180 },
                {
                  title: "Действия",
                  key: "actions",
                  width: 220,
                  render: (_, record) => (
                    <Space>
                      <Button size="small" onClick={() => openEditGuestModal(record)}>
                        Изменить
                      </Button>
                      <Popconfirm
                        title="Удалить гостя из проживания?"
                        okText="Удалить"
                        cancelText="Отмена"
                        onConfirm={() => handleDeleteGuest(record.id)}
                      >
                        <Button size="small" danger>
                          Удалить
                        </Button>
                      </Popconfirm>
                    </Space>
                  ),
                },
              ]}
              locale={{ emptyText: "Гости не найдены" }}
            />
          </Card>
        </>
      )}

      <Modal
        title="Редактировать проживание"
        open={isStayModalOpen}
        onCancel={closeStayEditModal}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={stayForm} onFinish={handleStaySave}>
          <Form.Item name="check_in_date" label="Дата заезда" rules={[{ required: true, message: "Укажите дату заезда" }]}>
            <DatePicker style={{ width: "100%" }} format="DD.MM.YYYY" />
          </Form.Item>
          <Form.Item name="planned_check_out_date" label="Плановый выезд">
            <DatePicker style={{ width: "100%" }} format="DD.MM.YYYY" />
          </Form.Item>
          <Form.Item name="status" label="Статус" rules={[{ required: true, message: "Выберите статус" }]}>
            <Select options={STAY_STATUS_OPTIONS} />
          </Form.Item>
          <Form.Item shouldUpdate noStyle>
            {({ getFieldValue }) => (
              <Form.Item
                name="actual_check_out_date"
                label="Фактический выезд"
                tooltip="Если статус «Выселен» и дата не задана, сервер подставит текущую дату"
              >
                <DatePicker
                  style={{ width: "100%" }}
                  format="DD.MM.YYYY"
                  disabled={getFieldValue("status") !== "Выселен"}
                />
              </Form.Item>
            )}
          </Form.Item>
          <Form.Item name="price_per_day" label="Цена за сутки">
            <InputNumber style={{ width: "100%" }} min={0} precision={2} />
          </Form.Item>
          <Form.Item name="comment" label="Комментарий">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Space style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button onClick={closeStayEditModal}>Отмена</Button>
            <Button type="primary" htmlType="submit" loading={saving}>
              Сохранить
            </Button>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={editingGuest ? "Редактировать гостя" : "Добавить гостя"}
        open={isGuestModalOpen}
        onCancel={closeGuestModal}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={guestForm} onFinish={handleGuestSave}>
          <Form.Item
            name="client_id"
            label="Клиент"
            rules={[{ required: true, message: "Выберите клиента" }]}
          >
            <Select
              showSearch
              disabled={Boolean(editingGuest)}
              options={clientOptions}
              optionFilterProp="label"
            />
          </Form.Item>
          <Form.Item
            name="guest_type"
            label="Роль гостя"
            rules={[{ required: true, message: "Выберите роль гостя" }]}
          >
            <Select options={GUEST_TYPE_OPTIONS} />
          </Form.Item>
          <Space style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button onClick={closeGuestModal}>Отмена</Button>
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
    </Space>
  );
}

