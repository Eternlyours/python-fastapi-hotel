import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Col,
  List,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import RoomMap from "../components/rooms/RoomMap.jsx";
import { getQuarterReport, getInvoices } from "../api/invoicesApi.js";
import { getAvailability, getRooms } from "../api/roomsApi.js";
import { getBookings } from "../api/bookingsApi.js";
import { getStays } from "../api/staysApi.js";
import { getCleaningSchedules } from "../api/cleaningApi.js";
import { getBookedRoomIdsForDate, getTodayIso } from "../utils/bookingUtils.js";
import { toRoomStatusFromAvailabilityRow } from "../utils/roomMapUtils.js";

const { Text } = Typography;

function getCurrentQuarter() {
  const month = new Date().getMonth() + 1;
  return Math.floor((month - 1) / 3) + 1;
}

function formatRub(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function fullName(person) {
  if (!person) return "Неизвестно";
  return [person.last_name, person.first_name, person.middle_name]
    .filter(Boolean)
    .join(" ");
}

function formatDateRu(value) {
  if (!value) return "—";
  const [year, month, day] = String(value).split("-");
  if (year && month && day) return `${day}.${month}.${year}`;
  return String(value);
}

function formatPeriod(startDate, endDate) {
  if (!startDate && !endDate) return "—";
  if (startDate && endDate && startDate === endDate) {
    return formatDateRu(startDate);
  }
  return `${formatDateRu(startDate)} — ${formatDateRu(endDate ?? startDate)}`;
}

const QUICK_ACTIONS = [
  { label: "Заселить клиента", target: "staysCheckIn" },
  { label: "Выселить клиента", target: "staysCheckout" },
  { label: "Создать бронь", target: "bookingsCreate" },
  { label: "Найти клиента", target: "clients" },
  { label: "Свободные места", target: "rooms" },
];

export default function DashboardPage({ refreshToken, onNavigateSection }) {
  const [isLoading, setIsLoading] = useState(false);
  const [availability, setAvailability] = useState(null);
  const [quarterReport, setQuarterReport] = useState(null);
  const [eventsToday, setEventsToday] = useState([]);
  const [unpaidInvoices, setUnpaidInvoices] = useState([]);
  const [cleaningToday, setCleaningToday] = useState([]);
  const [bookedRoomIdsToday, setBookedRoomIdsToday] = useState(new Set());

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const year = new Date().getFullYear();
        const quarter = getCurrentQuarter();
        const today = getTodayIso();

        const [
          availabilityResult,
          quarterResult,
          roomsResult,
          cleaningResult,
          bookingsTodayResult,
          checkInStaysTodayResult,
          checkOutStaysTodayResult,
          unpaidInvoicesResult,
        ] = await Promise.allSettled([
          getAvailability(today),
          getQuarterReport(year, quarter),
          getRooms({ limit: 500, offset: 0 }),
          getCleaningSchedules({ target_date: today, limit: 500, offset: 0 }),
          getBookings({ limit: 200, offset: 0, date_from: today }),
          getStays({ limit: 200, offset: 0, check_in_date: today }),
          getStays({ limit: 200, offset: 0, actual_check_out_date: today }),
          getInvoices({ limit: 200, offset: 0, status: "Создан" }),
        ]);

        const availabilityData =
          availabilityResult.status === "fulfilled"
            ? availabilityResult.value
            : { rooms: [] };
        const quarterData =
          quarterResult.status === "fulfilled"
            ? quarterResult.value
            : { total_income: 0 };
        const roomsData =
          roomsResult.status === "fulfilled" ? roomsResult.value : [];
        const cleaningData =
          cleaningResult.status === "fulfilled" ? cleaningResult.value : [];
        const bookingsToday =
          bookingsTodayResult.status === "fulfilled" ? bookingsTodayResult.value : [];
        const checkInStaysToday =
          checkInStaysTodayResult.status === "fulfilled" ? checkInStaysTodayResult.value : [];
        const checkOutStaysToday =
          checkOutStaysTodayResult.status === "fulfilled" ? checkOutStaysTodayResult.value : [];
        const unpaidInvoicesToday =
          unpaidInvoicesResult.status === "fulfilled" ? unpaidInvoicesResult.value : [];
        const todayBookedRoomIds = getBookedRoomIdsForDate(bookingsToday, today);

        const roomTypeById = new Map(
          roomsData.map((room) => [
            room.id,
            room.room_type?.name ?? `Тип ${room.room_type_id}`,
          ])
        );
        const mappedAvailabilityRooms = (availabilityData?.rooms ?? []).map(
          (item) => ({
            ...item,
            roomTypeName:
              roomTypeById.get(item.room.id) ?? `Тип ${item.room.room_type_id}`,
          })
        );

        const bookingEvents = bookingsToday
          .filter((booking) => booking.date_from === today)
          .map((booking) => ({
            key: `booking-${booking.id}`,
            kind: "Бронь",
            kindColor: "blue",
            guest: fullName(booking.main_client?.person),
            roomNumber: booking.room?.number,
          }));

        const checkInEvents = checkInStaysToday
          .filter((stay) => stay.check_in_date === today)
          .map((stay) => ({
            key: `checkin-${stay.id}`,
            kind: "Заезд",
            kindColor: "green",
            guest: fullName(stay.main_guest?.person),
            roomNumber: stay.room?.number,
          }));

        const checkOutEvents = checkOutStaysToday
          .filter((stay) => stay.actual_check_out_date === today)
          .map((stay) => ({
            key: `checkout-${stay.id}`,
            kind: "Выезд",
            kindColor: "red",
            guest: fullName(stay.main_guest?.person),
            roomNumber: stay.room?.number,
          }));

        const unpaid = unpaidInvoicesToday
          .filter((invoice) => invoice.status === "Создан")
          .map((invoice) => ({
            key: invoice.id,
            invoiceNumber: invoice.invoice_number,
            client: fullName(invoice.main_guest?.person),
            roomNumber: invoice.stay?.room?.number,
            amount: formatRub(invoice.total_amount),
          }));

        const cleaningRows = cleaningData.map((item) => {
          return {
            key: item.id,
            floorLabel: `${item.floor?.number} этаж`,
            roomRange: `${item.floor?.number}01-${item.floor?.number}15`,
            period: formatPeriod(item.start_date, item.end_date),
            employee: fullName(item.employee?.person),
          };
        });

        setAvailability({ ...availabilityData, rooms: mappedAvailabilityRooms });
        setQuarterReport(quarterData);
        setEventsToday([...bookingEvents, ...checkInEvents, ...checkOutEvents]);
        setUnpaidInvoices(unpaid);
        setCleaningToday(cleaningRows);
        setBookedRoomIdsToday(todayBookedRoomIds);

        const failedBlocks = [];
        if (availabilityResult.status === "rejected") {
          failedBlocks.push("свободные места");
        }
        if (quarterResult.status === "rejected") {
          failedBlocks.push("квартальный доход");
        }
        if (roomsResult.status === "rejected") {
          failedBlocks.push("карта номеров");
        }
        if (cleaningResult.status === "rejected") {
          failedBlocks.push("уборка");
        }
        if (
          bookingsTodayResult.status === "rejected" ||
          checkInStaysTodayResult.status === "rejected" ||
          checkOutStaysTodayResult.status === "rejected"
        ) {
          failedBlocks.push("события сегодня");
        }
        if (unpaidInvoicesResult.status === "rejected") {
          failedBlocks.push("неоплаченные счета");
        }

        if (failedBlocks.length > 0) {
          message.warning(
            `Часть данных не загрузилась: ${failedBlocks.join(", ")}`
          );
        }
      } catch (error) {
        message.error("Не удалось загрузить главную панель");
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [refreshToken]);

  const rooms = availability?.rooms ?? [];
  const occupiedRoomsCount = rooms.filter(
    (item) => item.occupied_places > 0
  ).length;
  const residentsCount = rooms.reduce(
    (sum, item) => sum + item.occupied_places,
    0
  );

  const roomMapItems = useMemo(
    () =>
      rooms.map((item) => ({
        id: item.room.id,
        number: item.room.number,
        capacity: item.capacity,
        freePlaces: item.free_places,
        roomTypeName: item.roomTypeName ?? `Тип ${item.room.room_type_id}`,
        status: toRoomStatusFromAvailabilityRow(item),
        isBookedToday: bookedRoomIdsToday.has(item.room.id),
      })),
    [rooms, bookedRoomIdsToday]
  );

  const eventsColumns = [
    {
      title: "Событие",
      dataIndex: "kind",
      key: "kind",
      width: 120,
      render: (value, row) => <Tag color={row.kindColor}>{value}</Tag>,
    },
    { title: "Клиент", dataIndex: "guest", key: "guest" },
    { title: "Номер", dataIndex: "roomNumber", key: "roomNumber", width: 90 },
  ];

  const unpaidColumns = [
    {
      title: "Счет",
      dataIndex: "invoiceNumber",
      key: "invoiceNumber",
      width: 150,
    },
    { title: "Клиент", dataIndex: "client", key: "client" },
    { title: "Комната", dataIndex: "roomNumber", key: "roomNumber", width: 90 },
    { title: "Сумма", dataIndex: "amount", key: "amount", width: 130 },
  ];

  return (
    <Space direction="vertical" size={16} className="dashboard-root">
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={12} lg={6}>
          <Card loading={isLoading}>
            <Statistic
              title="Свободные номера"
              value={availability?.free_rooms_count ?? 0}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={12} lg={6}>
          <Card loading={isLoading}>
            <Statistic title="Занятые номера" value={occupiedRoomsCount} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={12} lg={6}>
          <Card loading={isLoading}>
            <Statistic title="Проживают" value={residentsCount} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={12} lg={6}>
          <Card loading={isLoading}>
            <Statistic
              title="Доход за текущий квартал"
              value={formatRub(quarterReport?.total_income)}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} xl={16}>
          <Card title="Карта номеров" loading={isLoading}>
            <RoomMap rooms={roomMapItems} />
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="Быстрые действия" loading={isLoading}>
            <List
              dataSource={QUICK_ACTIONS}
              renderItem={(item) => (
                <List.Item className="quick-action-item">
                  <Button type="link" onClick={() => onNavigateSection?.(item.target)}>
                    {item.label}
                  </Button>
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} xl={8}>
          <Card title="Сегодня" loading={isLoading}>
            <Table
              columns={eventsColumns}
              dataSource={eventsToday}
              pagination={false}
              size="small"
              scroll={{ y: 330 }}
            />
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="Неоплаченные счета" loading={isLoading}>
            <Table
              columns={unpaidColumns}
              dataSource={unpaidInvoices}
              pagination={false}
              size="small"
            />
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="Уборка" loading={isLoading}>
            <List
              dataSource={cleaningToday}
              renderItem={(item) => (
                <List.Item className="cleaning-item">
                  <div className="cleaning-item-left">
                    <Text strong>{item.floorLabel}</Text>
                    <Text type="secondary">{item.roomRange}</Text>
                  </div>
                  <div className="cleaning-item-right">
                    <Text type="secondary">{item.period}</Text>
                    <Text>{item.employee}</Text>
                  </div>
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </Space>
  );
}
