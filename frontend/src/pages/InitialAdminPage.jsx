import { Button, Card, Form, Input, Space, Typography, message } from "antd";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { setupInitialAdmin } from "../api/authApi";

const { Title, Text } = Typography;

export default function InitialAdminPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values) => {
    setLoading(true);
    try {
      await setupInitialAdmin(values);
      message.success("Первый администратор успешно создан");
      navigate("/login", { replace: true });
    } catch (error) {
      const detail =
        error?.response?.data?.detail ?? "Не удалось инициализировать администратора";
      message.error(detail);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <Card className="auth-card auth-card-wide">
        <Space direction="vertical" size={16} style={{ width: "100%" }}>
          <div>
            <Title level={3} style={{ marginBottom: 4 }}>
              Инициализация первого администратора
            </Title>
          </div>

          <Form
            layout="vertical"
            onFinish={onFinish}
            initialValues={{
              username: "admin",
              password: "admin",
              last_name: "Администратор",
              first_name: "Администратор",
              middle_name: "Администратор",
              passport_number: "9999 000001",
              phone: "+7 900 000-00-00",
            }}
          >
            <Form.Item
              label="Логин"
              name="username"
              rules={[{ required: true, message: "Укажите логин" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              label="Пароль"
              name="password"
              rules={[{ required: true, message: "Укажите пароль" }]}
            >
              <Input.Password />
            </Form.Item>
            <Form.Item
              label="Фамилия"
              name="last_name"
              rules={[{ required: true, message: "Укажите фамилию" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              label="Имя"
              name="first_name"
              rules={[{ required: true, message: "Укажите имя" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item label="Отчество" name="middle_name">
              <Input />
            </Form.Item>
            <Form.Item
              label="Паспорт"
              name="passport_number"
              rules={[{ required: true, message: "Укажите паспорт" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              label="Телефон"
              name="phone"
              rules={[{ required: true, message: "Укажите телефон" }]}
            >
              <Input />
            </Form.Item>

            <Space direction="vertical" style={{ width: "100%" }}>
              <Button type="primary" htmlType="submit" loading={loading} block>
                Создать админа
              </Button>
              <Button onClick={() => navigate("/login")} block>
                Назад ко входу
              </Button>
            </Space>
          </Form>
        </Space>
      </Card>
    </div>
  );
}
