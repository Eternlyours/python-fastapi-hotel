import { Button, Card, Form, Input, Space, Typography, message } from "antd";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../app/AuthProvider.jsx";

const { Title, Text } = Typography;

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values) => {
    setLoading(true);
    try {
      await login(values);
      message.success("Вход выполнен успешно");
      navigate("/", { replace: true });
    } catch (error) {
      const detail =
        error?.response?.data?.detail ?? "Не удалось выполнить вход";
      message.error(detail);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <Card className="auth-card">
        <Space direction="vertical" size={16} style={{ width: "100%" }}>
          <div>
            <Title level={3} style={{ marginBottom: 4 }}>
              Вход в систему управления отелем
            </Title>
            <Text type="secondary">
              Введите юзернейм и пароль сотрудника
            </Text>
          </div>

          <Form
            layout="vertical"
            onFinish={onFinish}
            initialValues={{ username: "admin", password: "admin" }}
          >
            <Form.Item
              label="Логин"
              name="username"
              rules={[{ required: true, message: "Укажите логин" }]}
            >
              <Input placeholder="admin" />
            </Form.Item>
            <Form.Item
              label="Пароль"
              name="password"
              rules={[{ required: true, message: "Укажите пароль" }]}
            >
              <Input.Password placeholder="*********" />
            </Form.Item>

            <Space direction="vertical" style={{ width: "100%" }}>
              <Button type="primary" htmlType="submit" loading={loading} block>
                Войти
              </Button>
              <Button type="link" onClick={() => navigate("/initial-admin")}>
                Впервый раз?
              </Button>
            </Space>
          </Form>
        </Space>
      </Card>
    </div>
  );
}
