import { Card, Typography } from "antd";

const { Text, Title } = Typography;

export default function ClientsPage({ selectedKey }) {
  return (
    <Card>
      <Title level={4}>Раздел «Люди и доступ»</Title>
      <Text type="secondary">Подраздел: {selectedKey}</Text>
    </Card>
  );
}
