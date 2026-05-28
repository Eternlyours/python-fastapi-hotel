import { Card, Typography } from "antd";

const { Text, Title } = Typography;

export default function EmployeesPage({ selectedKey }) {
  return (
    <Card>
      <Title level={4}>Раздел «Сотрудники / Пользователи»</Title>
      <Text type="secondary">Подраздел: {selectedKey}</Text>
    </Card>
  );
}
