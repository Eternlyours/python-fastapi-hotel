import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Descriptions,
  Empty,
  Form,
  Input,
  InputNumber,
  List,
  message,
  Modal,
  Popconfirm,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from "antd";
import {
  createAdditionalService,
  deleteAdditionalService,
  getAdditionalServices,
  updateAdditionalService,
} from "../api/additionalServicesApi.js";
import { createCity, deleteCity, getCities, updateCity } from "../api/citiesApi.js";
import { createFloor, deleteFloor, getFloors, updateFloor } from "../api/floorsApi.js";
import {
  createRoomType,
  deleteRoomType,
  getRoomTypes,
  updateRoomType,
} from "../api/roomTypesApi.js";

const { Paragraph, Text, Title } = Typography;

function formatPrice(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

const CATALOG_CONFIG = {
  cities: {
    title: "Города",
    load: () => getCities({ limit: 500, offset: 0 }),
    create: createCity,
    update: updateCity,
    remove: deleteCity,
    rowKey: "id",
    fields: [
      {
        name: "name",
        label: "Название города",
        type: "text",
        rules: [{ required: true, message: "Укажите название города" }],
      },
    ],
    buildPayload: (values) => ({
      name: values.name?.trim(),
    }),
    columns: [
      { title: "ID", dataIndex: "id", key: "id", width: 90 },
      { title: "Город", dataIndex: "name", key: "name" },
    ],
  },
  floors: {
    title: "Этажи",
    load: () => getFloors({ limit: 500, offset: 0 }),
    create: createFloor,
    update: updateFloor,
    remove: deleteFloor,
    rowKey: "id",
    fields: [
      {
        name: "number",
        label: "Номер этажа",
        type: "number",
        min: 1,
        precision: 0,
        rules: [{ required: true, message: "Укажите номер этажа" }],
      },
      {
        name: "description",
        label: "Описание",
        type: "textarea",
      },
    ],
    buildPayload: (values) => ({
      number: values.number,
      description: values.description?.trim() || null,
    }),
    columns: [
      { title: "ID", dataIndex: "id", key: "id", width: 90 },
      {
        title: "Этаж",
        dataIndex: "number",
        key: "number",
        width: 120,
        render: (value) => `${value} этаж`,
      },
      {
        title: "Номера",
        key: "rooms",
        render: (_, record) => `${record.rooms?.length ?? 0} шт.`,
      },
    ],
    hasDetails: true,
    renderDetails: (item) => (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Descriptions column={1} size="small" bordered>
          <Descriptions.Item label="Этаж">{item.number}</Descriptions.Item>
          <Descriptions.Item label="Описание">
            {item.description || "Не указано"}
          </Descriptions.Item>
          <Descriptions.Item label="Количество номеров">
            {item.rooms?.length ?? 0}
          </Descriptions.Item>
        </Descriptions>

        <Card size="small" title="Номера на этаже">
          {item.rooms?.length ? (
            <Space wrap>
              {item.rooms.map((room) => (
                <Tag key={room.id} color={room.is_active ? "blue" : "default"}>
                  №{room.number}
                </Tag>
              ))}
            </Space>
          ) : (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Номеров пока нет" />
          )}
        </Card>
      </Space>
    ),
  },
  roomTypes: {
    title: "Типы номеров",
    load: () => getRoomTypes({ limit: 500, offset: 0 }),
    create: createRoomType,
    update: updateRoomType,
    remove: deleteRoomType,
    rowKey: "id",
    fields: [
      {
        name: "name",
        label: "Название типа",
        type: "text",
        rules: [{ required: true, message: "Укажите название типа номера" }],
      },
      {
        name: "default_capacity",
        label: "Вместимость",
        type: "number",
        min: 1,
        precision: 0,
        rules: [{ required: true, message: "Укажите вместимость" }],
      },
      {
        name: "default_price",
        label: "Цена за сутки",
        type: "number",
        min: 0,
        precision: 2,
        rules: [{ required: true, message: "Укажите цену" }],
      },
      {
        name: "description",
        label: "Описание",
        type: "textarea",
      },
    ],
    buildPayload: (values) => ({
      name: values.name?.trim(),
      default_capacity: values.default_capacity,
      default_price: values.default_price,
      description: values.description?.trim() || null,
    }),
    columns: [
      { title: "ID", dataIndex: "id", key: "id", width: 90 },
      { title: "Тип номера", dataIndex: "name", key: "name" },
      {
        title: "Вместимость",
        dataIndex: "default_capacity",
        key: "default_capacity",
        width: 140,
      },
      {
        title: "Цена",
        dataIndex: "default_price",
        key: "default_price",
        width: 160,
        render: (value) => formatPrice(value),
      },
    ],
    hasDetails: true,
    renderDetails: (item) => (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Descriptions column={1} size="small" bordered>
          <Descriptions.Item label="Название">{item.name}</Descriptions.Item>
          <Descriptions.Item label="Вместимость">
            {item.default_capacity} мест
          </Descriptions.Item>
          <Descriptions.Item label="Стандартная цена">
            {formatPrice(item.default_price)}
          </Descriptions.Item>
          <Descriptions.Item label="Описание">
            {item.description || "Не указано"}
          </Descriptions.Item>
          <Descriptions.Item label="Количество комнат">
            {item.rooms?.length ?? 0}
          </Descriptions.Item>
        </Descriptions>

        <Card size="small" title="Комнаты этого типа">
          {item.rooms?.length ? (
            <List
              size="small"
              dataSource={item.rooms}
              renderItem={(room) => (
                <List.Item>
                  <Text>
                    №{room.number}
                    {room.is_active ? "" : " • не активен"}
                  </Text>
                </List.Item>
              )}
            />
          ) : (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Комнат пока нет" />
          )}
        </Card>
      </Space>
    ),
  },
  additionalServices: {
    title: "Доп. услуги / Оснащение",
    load: () => getAdditionalServices({ limit: 500, offset: 0 }),
    create: createAdditionalService,
    update: updateAdditionalService,
    remove: deleteAdditionalService,
    rowKey: "id",
    fields: [
      {
        name: "name",
        label: "Название",
        type: "text",
        rules: [{ required: true, message: "Укажите название услуги" }],
      },
      {
        name: "price",
        label: "Стоимость",
        type: "number",
        min: 0,
        precision: 2,
        rules: [{ required: true, message: "Укажите стоимость" }],
      },
      {
        name: "description",
        label: "Описание",
        type: "textarea",
      },
      {
        name: "is_paid",
        label: "Платная услуга",
        type: "switch",
      },
      {
        name: "is_active",
        label: "Активна",
        type: "switch",
      },
    ],
    buildPayload: (values) => ({
      name: values.name?.trim(),
      description: values.description?.trim() || null,
      price: values.price,
      is_paid: values.is_paid ?? false,
      is_active: values.is_active ?? true,
    }),
    columns: [
      { title: "ID", dataIndex: "id", key: "id", width: 90 },
      { title: "Название", dataIndex: "name", key: "name" },
      {
        title: "Цена",
        dataIndex: "price",
        key: "price",
        width: 140,
        render: (value) => formatPrice(value),
      },
      {
        title: "Статус",
        key: "status",
        width: 220,
        render: (_, record) => (
          <Space wrap>
            <Tag color={record.is_active ? "green" : "default"}>
              {record.is_active ? "Активна" : "Отключена"}
            </Tag>
            <Tag color={record.is_paid ? "gold" : "blue"}>
              {record.is_paid ? "Платная" : "Бесплатная"}
            </Tag>
          </Space>
        ),
      },
    ],
  },
};

function renderField(field) {
  if (field.type === "textarea") {
    return <Input.TextArea rows={4} placeholder={field.label} />;
  }
  if (field.type === "number") {
    return (
      <InputNumber
        style={{ width: "100%" }}
        min={field.min}
        precision={field.precision}
        placeholder={field.label}
      />
    );
  }
  if (field.type === "switch") {
    return <Switch />;
  }
  return <Input placeholder={field.label} />;
}

export default function CatalogsPage({ selectedKey, refreshToken }) {
  const [form] = Form.useForm();
  const [items, setItems] = useState([]);
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const config = CATALOG_CONFIG[selectedKey] ?? CATALOG_CONFIG.cities;

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedItemId) ?? items[0] ?? null,
    [items, selectedItemId]
  );

  const columns = useMemo(() => {
    return [
      ...config.columns,
      {
        title: "Действия",
        key: "actions",
        width: 180,
        render: (_, record) => (
          <Space size={8}>
            <Button size="small" onClick={() => openEditModal(record)}>
              Изменить
            </Button>
            <Popconfirm
              title="Удалить запись?"
              description="Действие необратимо."
              okText="Удалить"
              cancelText="Отмена"
              onConfirm={() => handleDelete(record.id)}
            >
              <Button size="small" danger>
                Удалить
              </Button>
            </Popconfirm>
          </Space>
        ),
      },
    ];
  }, [config, items]);

  useEffect(() => {
    let ignore = false;

    async function loadItems() {
      setLoading(true);
      try {
        const data = await config.load();
        if (!ignore) {
          setItems(data);
          setSelectedItemId((currentId) => {
            if (data.some((item) => item.id === currentId)) {
              return currentId;
            }
            return data[0]?.id ?? null;
          });
        }
      } catch (error) {
        if (!ignore) {
          const detail =
            error?.response?.data?.detail || "Не удалось загрузить данные справочника";
          message.error(detail);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadItems();
    return () => {
      ignore = true;
    };
  }, [config, refreshToken]);

  function openCreateModal() {
    setEditingItem(null);
    form.resetFields();
    form.setFieldsValue({
      is_paid: false,
      is_active: true,
    });
    setIsModalOpen(true);
  }

  function openEditModal(item) {
    setEditingItem(item);
    form.resetFields();
    form.setFieldsValue(item);
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingItem(null);
    form.resetFields();
  }

  async function reloadItems(nextSelectedId = selectedItemId) {
    const data = await config.load();
    setItems(data);
    setSelectedItemId(data.some((item) => item.id === nextSelectedId) ? nextSelectedId : data[0]?.id ?? null);
  }

  async function handleDelete(itemId) {
    try {
      await config.remove(itemId);
      await reloadItems(selectedItemId === itemId ? null : selectedItemId);
      message.success("Запись удалена");
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось удалить запись";
      message.error(detail);
    }
  }

  async function handleSubmit(values) {
    setSubmitting(true);
    try {
      const payload = config.buildPayload(values);
      if (editingItem) {
        await config.update(editingItem.id, payload);
        await reloadItems(editingItem.id);
        message.success("Запись обновлена");
      } else {
        const created = await config.create(payload);
        await reloadItems(created.id);
        message.success("Запись создана");
      }
      closeModal();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось сохранить запись";
      message.error(detail);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card>
        <Space
          align="start"
          style={{ width: "100%", justifyContent: "space-between" }}
          wrap
        >
          <div>
            <Title level={3} style={{ marginBottom: 4 }}>
              {config.title}
            </Title>
            <Paragraph type="secondary" style={{ marginBottom: 0 }}>
              {config.subtitle}
            </Paragraph>
          </div>
          <Button type="primary" onClick={openCreateModal}>
            Добавить запись
          </Button>
        </Space>
      </Card>

      <div className={config.hasDetails ? "catalog-layout" : ""}>
        <Card className={config.hasDetails ? "catalog-main-card" : ""}>
          <Space direction="vertical" size={12} style={{ width: "100%" }}>
            <Text type="secondary">Всего записей: {items.length}</Text>
            <Table
              rowKey={config.rowKey}
              loading={loading}
              dataSource={items}
              columns={columns}
              pagination={{ pageSize: 10, showSizeChanger: false }}
              scroll={{ x: 820 }}
              onRow={(record) => ({
                onClick: () => setSelectedItemId(record.id),
              })}
              rowClassName={(record) =>
                record.id === selectedItem?.id ? "catalog-row-selected" : ""
              }
            />
          </Space>
        </Card>

        {config.hasDetails ? (
          <Card className="catalog-side-card" title="Карточка записи">
            {selectedItem ? (
              config.renderDetails(selectedItem)
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Запись не выбрана" />
            )}
          </Card>
        ) : null}
      </div>

      <Modal
        title={editingItem ? `Редактировать: ${config.title}` : `Новая запись: ${config.title}`}
        open={isModalOpen}
        onCancel={closeModal}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={form} onFinish={handleSubmit}>
          {config.fields.map((field) => (
            <Form.Item
              key={field.name}
              name={field.name}
              label={field.label}
              rules={field.rules}
              valuePropName={field.type === "switch" ? "checked" : "value"}
            >
              {renderField(field)}
            </Form.Item>
          ))}

          <Space style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button onClick={closeModal}>Отмена</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              {editingItem ? "Сохранить" : "Создать"}
            </Button>
          </Space>
        </Form>
      </Modal>
    </Space>
  );
}
