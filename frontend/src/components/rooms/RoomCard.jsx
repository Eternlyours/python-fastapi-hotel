import { Card, Tag, Typography } from "antd";

const { Text, Title } = Typography;

const statusToTag = {
  free: { text: "Свободен", color: "green" },
  partial: { text: "Частично занят", color: "gold" },
  occupied: { text: "Занято", color: "red" },
  inactive: { text: "Не активен", color: "default" },
};

function formatPrice(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

export default function RoomCard({ room, isSelected = false, onClick }) {
  const tag = statusToTag[room.status] ?? statusToTag.inactive;

  return (
    <Card
      size="small"
      className={`room-card room-card-${room.status} ${isSelected ? "room-card-selected" : ""} ${onClick ? "room-card-clickable" : ""}`}
      onClick={onClick}
      hoverable={Boolean(onClick)}
    >
      <Title level={3} className="room-card-number">
        {room.number}
      </Title>
      <div className="room-card-caption">
        <Tag color={tag.color}>{tag.text}</Tag>
        {room.isBookedToday ? <Tag color="blue">Бронь сегодня</Tag> : null}
      </div>
      <div className="room-card-caption">
        <Text type="secondary">{room.floorName ?? "Этаж не указан"}</Text>
      </div>
      <div className="room-card-caption">
        <Text>{room.roomTypeName}</Text>
      </div>
      <div className="room-card-caption">
        <Text>
          {room.freePlaces} / {room.capacity} свободно
        </Text>
      </div>
      <div className="room-card-caption">
        <Text strong>{formatPrice(room.dailyPrice)} / сутки</Text>
      </div>
    </Card>
  );
}
