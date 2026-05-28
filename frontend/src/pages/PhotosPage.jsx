import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Col,
  Form,
  Image,
  Input,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import { getPersons, uploadPersonPhoto } from "../api/personsApi.js";
import { getRooms, uploadRoomPhoto } from "../api/roomsApi.js";

const { Text, Title } = Typography;

function resolvePhotoUrl(url) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
  return `${apiBaseUrl}${url}`;
}

function fullName(person) {
  if (!person) return "Не указано";
  return [person.last_name, person.first_name, person.middle_name].filter(Boolean).join(" ");
}

export default function PhotosPage({ refreshToken }) {
  const [loading, setLoading] = useState(false);
  const [uploadingPerson, setUploadingPerson] = useState(false);
  const [uploadingRoom, setUploadingRoom] = useState(false);
  const [persons, setPersons] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [personPhotoFileList, setPersonPhotoFileList] = useState([]);
  const [roomPhotoFileList, setRoomPhotoFileList] = useState([]);
  const [personUploadForm] = Form.useForm();
  const [roomUploadForm] = Form.useForm();

  const loadData = async () => {
    setLoading(true);
    try {
      const [personsData, roomsData] = await Promise.all([
        getPersons({ kind: "all", limit: 500, offset: 0 }),
        getRooms({ limit: 500, offset: 0 }),
      ]);
      setPersons(personsData);
      setRooms(roomsData);
    } catch {
      message.error("Не удалось загрузить фотографии");
      setPersons([]);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;

    async function runLoad() {
      try {
        const [personsData, roomsData] = await Promise.all([
          getPersons({ kind: "all", limit: 500, offset: 0 }),
          getRooms({ limit: 500, offset: 0 }),
        ]);
        if (!ignore) {
          setPersons(personsData);
          setRooms(roomsData);
        }
      } catch {
        if (!ignore) {
          message.error("Не удалось загрузить фотографии");
          setPersons([]);
          setRooms([]);
        }
      }
    }

    setLoading(true);
    runLoad().finally(() => {
      if (!ignore) {
        setLoading(false);
      }
    });
    return () => {
      ignore = true;
    };
  }, [refreshToken]);

  const personPhotoRows = useMemo(() => {
    const rows = [];
    for (const person of persons) {
      for (const photo of person.photos ?? []) {
        rows.push({
          key: `person-${person.id}-${photo.id}`,
          photo_id: photo.id,
          owner_id: person.id,
          owner_name: fullName(person),
          is_main: photo.is_main,
          description: photo.description || "—",
          url: photo.url,
          created_at: photo.created_at,
        });
      }
    }
    return rows;
  }, [persons]);

  const roomPhotoRows = useMemo(() => {
    const rows = [];
    for (const room of rooms) {
      for (const photo of room.photos ?? []) {
        rows.push({
          key: `room-${room.id}-${photo.id}`,
          photo_id: photo.id,
          room_id: room.id,
          room_number: room.number,
          is_main: photo.is_main,
          description: photo.description || "—",
          url: photo.url,
          created_at: photo.created_at,
        });
      }
    }
    return rows;
  }, [rooms]);

  const personOptions = useMemo(
    () =>
      persons.map((person) => ({
        value: person.id,
        label: `${fullName(person)} (${person.passport_number || "без паспорта"})`,
      })),
    [persons]
  );

  const roomOptions = useMemo(
    () =>
      rooms.map((room) => ({
        value: room.id,
        label: `Номер ${room.number}${room.floor?.number ? ` • ${room.floor.number} этаж` : ""}`,
      })),
    [rooms]
  );

  const handleUploadPerson = async (values) => {
    const file = personPhotoFileList?.[0]?.originFileObj;
    if (!file) {
      message.warning("Выберите файл фотографии для человека");
      return;
    }

    setUploadingPerson(true);
    try {
      await uploadPersonPhoto(values.person_id, file, {
        is_main: values.is_main ?? true,
        description: values.description?.trim() || null,
      });
      message.success("Фотография человека загружена");
      personUploadForm.resetFields();
      personUploadForm.setFieldsValue({ is_main: true });
      setPersonPhotoFileList([]);
      await loadData();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось загрузить фото человека";
      message.error(detail);
    } finally {
      setUploadingPerson(false);
    }
  };

  const handleUploadRoom = async (values) => {
    const file = roomPhotoFileList?.[0]?.originFileObj;
    if (!file) {
      message.warning("Выберите файл фотографии для номера");
      return;
    }

    setUploadingRoom(true);
    try {
      await uploadRoomPhoto(values.room_id, file, {
        is_main: values.is_main ?? true,
        description: values.description?.trim() || null,
      });
      message.success("Фотография номера загружена");
      roomUploadForm.resetFields();
      roomUploadForm.setFieldsValue({ is_main: true });
      setRoomPhotoFileList([]);
      await loadData();
    } catch (error) {
      const detail = error?.response?.data?.detail || "Не удалось загрузить фото номера";
      message.error(detail);
    } finally {
      setUploadingRoom(false);
    }
  };

  const personColumns = [
    {
      title: "Превью",
      dataIndex: "url",
      key: "preview",
      width: 130,
      render: (url, row) => {
        const src = resolvePhotoUrl(url);
        return src ? (
          <Image width={84} height={64} style={{ objectFit: "cover", borderRadius: 8 }} src={src} />
        ) : (
          <Text type="secondary">Нет URL</Text>
        );
      },
    },
    { title: "ID фото", dataIndex: "photo_id", key: "photo_id", width: 90 },
    { title: "ID Person", dataIndex: "owner_id", key: "owner_id", width: 100 },
    { title: "ФИО", dataIndex: "owner_name", key: "owner_name" },
    {
      title: "Основное",
      dataIndex: "is_main",
      key: "is_main",
      width: 110,
      render: (value) => (value ? <Tag color="green">Да</Tag> : <Tag>Нет</Tag>),
    },
    { title: "Описание", dataIndex: "description", key: "description", width: 220 },
    { title: "Создано", dataIndex: "created_at", key: "created_at", width: 170 },
  ];

  const roomColumns = [
    {
      title: "Превью",
      dataIndex: "url",
      key: "preview",
      width: 130,
      render: (url) => {
        const src = resolvePhotoUrl(url);
        return src ? (
          <Image width={84} height={64} style={{ objectFit: "cover", borderRadius: 8 }} src={src} />
        ) : (
          <Text type="secondary">Нет URL</Text>
        );
      },
    },
    { title: "ID фото", dataIndex: "photo_id", key: "photo_id", width: 90 },
    { title: "ID Room", dataIndex: "room_id", key: "room_id", width: 90 },
    { title: "Номер", dataIndex: "room_number", key: "room_number", width: 120 },
    {
      title: "Основное",
      dataIndex: "is_main",
      key: "is_main",
      width: 110,
      render: (value) => (value ? <Tag color="green">Да</Tag> : <Tag>Нет</Tag>),
    },
    { title: "Описание", dataIndex: "description", key: "description", width: 220 },
    { title: "Создано", dataIndex: "created_at", key: "created_at", width: 170 },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card>
        <Space direction="vertical" size={4}>
          <Title level={3} style={{ marginBottom: 0 }}>
            Фотографии
          </Title>
        </Space>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Загрузить фото человека" loading={loading}>
            <Form
              form={personUploadForm}
              layout="vertical"
              initialValues={{ is_main: true }}
              onFinish={handleUploadPerson}
            >
              <Form.Item
                name="person_id"
                label="Физическое лицо"
                rules={[{ required: true, message: "Выберите человека" }]}
              >
                <Select
                  showSearch
                  optionFilterProp="label"
                  options={personOptions}
                  placeholder="Выберите физическое лицо"
                />
              </Form.Item>
              <Form.Item label="Файл фотографии" required>
                <Upload
                  beforeUpload={() => false}
                  fileList={personPhotoFileList}
                  onChange={({ fileList }) => setPersonPhotoFileList(fileList)}
                  maxCount={1}
                  accept="image/*"
                >
                  <Button>Выбрать фото</Button>
                </Upload>
              </Form.Item>
              <Form.Item name="description" label="Описание">
                <Input placeholder="Например: профиль сотрудника" />
              </Form.Item>
              <Form.Item name="is_main" label="Основное фото" valuePropName="checked">
                <Switch />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={uploadingPerson}>
                Загрузить фото человека
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Загрузить фото номера" loading={loading}>
            <Form
              form={roomUploadForm}
              layout="vertical"
              initialValues={{ is_main: true }}
              onFinish={handleUploadRoom}
            >
              <Form.Item
                name="room_id"
                label="Номер"
                rules={[{ required: true, message: "Выберите номер" }]}
              >
                <Select
                  showSearch
                  optionFilterProp="label"
                  options={roomOptions}
                  placeholder="Выберите номер"
                />
              </Form.Item>
              <Form.Item label="Файл фотографии" required>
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
              <Form.Item name="description" label="Описание">
                <Input placeholder="Например: основной вид номера" />
              </Form.Item>
              <Form.Item name="is_main" label="Основное фото" valuePropName="checked">
                <Switch />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={uploadingRoom}>
                Загрузить фото номера
              </Button>
            </Form>
          </Card>
        </Col>
      </Row>

      <Card title="Фото людей" loading={loading}>
        <Table
          size="small"
          columns={personColumns}
          dataSource={personPhotoRows}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          scroll={{ x: 1000 }}
        />
      </Card>

      <Card title="Фото номеров" loading={loading}>
        <Table
          size="small"
          columns={roomColumns}
          dataSource={roomPhotoRows}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          scroll={{ x: 1000 }}
        />
      </Card>
    </Space>
  );
}
