import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Form,
  Image,
  Input,
  Modal,
  Popconfirm,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import { useAuth } from "../app/AuthProvider.jsx";
import { getMyProfile, updateMyProfile } from "../api/profileApi.js";
import {
  deletePersonPhoto,
  updatePersonPhoto,
  uploadPersonPhoto,
} from "../api/personsApi.js";

const { Title, Text } = Typography;

function resolvePhotoUrl(url) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
  return `${apiBaseUrl}${url}`;
}

function toProfilePayload(values) {
  const payload = {};
  if (values.username?.trim()) payload.username = values.username.trim();
  if (values.password?.trim()) payload.password = values.password.trim();
  if (values.last_name?.trim()) payload.last_name = values.last_name.trim();
  if (values.first_name?.trim()) payload.first_name = values.first_name.trim();
  payload.middle_name = values.middle_name?.trim() || null;
  if (values.passport_number?.trim()) payload.passport_number = values.passport_number.trim();
  if (values.phone?.trim()) payload.phone = values.phone.trim();
  return payload;
}

export default function ProfilePage({ selectedKey, refreshToken }) {
  const { refreshCurrentUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [updatingPhoto, setUpdatingPhoto] = useState(false);
  const [profile, setProfile] = useState(null);
  const [uploadFileList, setUploadFileList] = useState([]);
  const [editingPhoto, setEditingPhoto] = useState(null);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);

  const [profileForm] = Form.useForm();
  const [uploadForm] = Form.useForm();
  const [photoForm] = Form.useForm();

  const loadProfile = async () => {
    setLoading(true);
    try {
      const data = await getMyProfile();
      setProfile(data);
      profileForm.setFieldsValue({
        username: data.user.username,
        role: data.user.role,
        last_name: data.person.last_name,
        first_name: data.person.first_name,
        middle_name: data.person.middle_name,
        passport_number: data.person.passport_number,
        phone: data.person.phone,
        password: "",
        password_repeat: "",
      });
    } catch (error) {
      const detail = error?.response?.data?.detail ?? "Не удалось загрузить профиль";
      message.error(detail);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedKey === "profile") {
      loadProfile();
    }
  }, [selectedKey, refreshToken]);

  const photoRows = useMemo(
    () =>
      (profile?.photos ?? []).map((photo) => ({
        ...photo,
        key: photo.id,
      })),
    [profile]
  );

  const handleSaveProfile = async (values) => {
    if (!profile) return;

    if ((values.password || values.password_repeat) && values.password !== values.password_repeat) {
      message.warning("Подтверждение пароля не совпадает");
      return;
    }

    setSaving(true);
    try {
      const payload = toProfilePayload(values);
      const updated = await updateMyProfile(payload);
      setProfile(updated);
      await refreshCurrentUser();
      message.success("Профиль обновлен");
      profileForm.setFieldValue("password", "");
      profileForm.setFieldValue("password_repeat", "");
    } catch (error) {
      const detail = error?.response?.data?.detail ?? "Не удалось сохранить профиль";
      message.error(detail);
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPhoto = async (values) => {
    if (!profile?.person?.id) return;
    const file = uploadFileList?.[0]?.originFileObj;
    if (!file) {
      message.warning("Выберите файл фотографии");
      return;
    }

    setUploading(true);
    try {
      await uploadPersonPhoto(profile.person.id, file, {
        is_main: values.is_main ?? true,
        description: values.description?.trim() || null,
      });
      message.success("Фотография добавлена");
      uploadForm.resetFields();
      uploadForm.setFieldValue("is_main", true);
      setUploadFileList([]);
      await loadProfile();
    } catch (error) {
      const detail = error?.response?.data?.detail ?? "Не удалось загрузить фотографию";
      message.error(detail);
    } finally {
      setUploading(false);
    }
  };

  const openEditPhotoModal = (photo) => {
    setEditingPhoto(photo);
    photoForm.setFieldsValue({
      is_main: photo.is_main,
      description: photo.description ?? "",
    });
    setIsPhotoModalOpen(true);
  };

  const handleSavePhoto = async (values) => {
    if (!profile?.person?.id || !editingPhoto) return;
    setUpdatingPhoto(true);
    try {
      await updatePersonPhoto(profile.person.id, editingPhoto.id, {
        is_main: values.is_main,
        description: values.description?.trim() || null,
      });
      message.success("Фотография обновлена");
      setIsPhotoModalOpen(false);
      setEditingPhoto(null);
      await loadProfile();
    } catch (error) {
      const detail = error?.response?.data?.detail ?? "Не удалось обновить фотографию";
      message.error(detail);
    } finally {
      setUpdatingPhoto(false);
    }
  };

  const handleDeletePhoto = async (photoId) => {
    if (!profile?.person?.id) return;
    try {
      await deletePersonPhoto(profile.person.id, photoId);
      message.success("Фотография удалена");
      await loadProfile();
    } catch (error) {
      const detail = error?.response?.data?.detail ?? "Не удалось удалить фотографию";
      message.error(detail);
    }
  };

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card loading={loading}>
        <Space direction="vertical" size={4}>
          <Title level={3} style={{ marginBottom: 0 }}>
            Профиль сотрудника
          </Title>
        </Space>
      </Card>

      <Card title="Данные пользователя и физического лица" loading={loading}>
        <Form form={profileForm} layout="vertical" onFinish={handleSaveProfile}>
          <div className="profile-form-grid">
            <Form.Item
              name="username"
              label="Логин"
              rules={[{ required: true, message: "Укажите логин" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item name="role" label="Роль">
              <Input disabled />
            </Form.Item>
            <Form.Item
              name="last_name"
              label="Фамилия"
              rules={[{ required: true, message: "Укажите фамилию" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="first_name"
              label="Имя"
              rules={[{ required: true, message: "Укажите имя" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item name="middle_name" label="Отчество">
              <Input />
            </Form.Item>
            <Form.Item
              name="passport_number"
              label="Паспорт"
              rules={[{ required: true, message: "Укажите паспорт" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="phone"
              label="Телефон"
              rules={[{ required: true, message: "Укажите телефон" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item name="password" label="Новый пароль">
              <Input.Password />
            </Form.Item>
            <Form.Item name="password_repeat" label="Повторите новый пароль">
              <Input.Password />
            </Form.Item>
          </div>
          <Button type="primary" htmlType="submit" loading={saving}>
            Сохранить профиль
          </Button>
        </Form>
      </Card>

      <Card title="Добавить фотографию профиля" loading={loading}>
        <Form form={uploadForm} layout="vertical" initialValues={{ is_main: true }} onFinish={handleUploadPhoto}>
          <div className="profile-form-grid">
            <Form.Item label="Файл фотографии" required>
              <Upload
                beforeUpload={() => false}
                fileList={uploadFileList}
                onChange={({ fileList }) => setUploadFileList(fileList)}
                maxCount={1}
                accept="image/*"
              >
                <Button>Выбрать фото</Button>
              </Upload>
            </Form.Item>
            <Form.Item name="description" label="Описание">
              <Input placeholder="Например: официальное фото профиля" />
            </Form.Item>
            <Form.Item name="is_main" label="Основная фотография" valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
          <Button type="primary" htmlType="submit" loading={uploading}>
            Загрузить фотографию
          </Button>
        </Form>
      </Card>

      <Card title="Список фотографий" loading={loading}>
        <Table
          rowKey="id"
          dataSource={photoRows}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          columns={[
            {
              title: "Превью",
              dataIndex: "url",
              key: "preview",
              width: 120,
              render: (url) => {
                const src = resolvePhotoUrl(url);
                return src ? (
                  <Image width={84} height={64} style={{ objectFit: "cover", borderRadius: 8 }} src={src} />
                ) : (
                  <Text type="secondary">Нет фото</Text>
                );
              },
            },
            { title: "ID", dataIndex: "id", key: "id", width: 90 },
            {
              title: "Статус",
              dataIndex: "is_main",
              key: "is_main",
              width: 140,
              render: (value) => (value ? <Tag color="green">Основная</Tag> : <Tag>Обычная</Tag>),
            },
            {
              title: "Описание",
              dataIndex: "description",
              key: "description",
              render: (value) => value || "—",
            },
            {
              title: "Загружена",
              dataIndex: "uploaded_at",
              key: "uploaded_at",
              width: 220,
            },
            {
              title: "Действия",
              key: "actions",
              width: 210,
              render: (_, row) => (
                <Space>
                  <Button type="link" onClick={() => openEditPhotoModal(row)}>
                    Редактировать
                  </Button>
                  <Popconfirm
                    title="Удалить фотографию?"
                    okText="Удалить"
                    cancelText="Отмена"
                    onConfirm={() => handleDeletePhoto(row.id)}
                  >
                    <Button type="link" danger>
                      Удалить
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        open={isPhotoModalOpen}
        title="Редактировать фотографию"
        onCancel={() => {
          setIsPhotoModalOpen(false);
          setEditingPhoto(null);
          photoForm.resetFields();
        }}
        footer={null}
        destroyOnClose
      >
        <Form form={photoForm} layout="vertical" onFinish={handleSavePhoto}>
          <Form.Item name="description" label="Описание">
            <Input />
          </Form.Item>
          <Form.Item name="is_main" label="Основная фотография" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={updatingPhoto}>
            Сохранить
          </Button>
        </Form>
      </Modal>
    </Space>
  );
}
