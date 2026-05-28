import { Button, Layout, Space, Typography } from "antd";

const { Header } = Layout;
const { Title, Text } = Typography;

export default function AppHeader({
  title,
  username,
  role,
  onSettleClient,
  onRefresh,
  onLogout,
}) {
  return (
    <Header className="app-header" style={{ display: "flex", justifyContent: "flex-end", alignItems: "center" }}>
      <Space wrap>
        <Text type="secondary">
          {role || "Сотрудник"}
          {username ? ` • ${username}` : ""}
        </Text>
        <Button type="primary" size="large" onClick={onSettleClient}>
          Заселить клиента
        </Button>
        <Button size="large" onClick={onRefresh}>
          Обновить
        </Button>
        <Button danger size="large" onClick={onLogout}>
          Выйти
        </Button>
      </Space>
    </Header>
  );
}
