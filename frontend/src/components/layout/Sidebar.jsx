import { Layout, Menu, Typography, Image } from "antd";

const { Sider } = Layout;
const { Text, Title } = Typography;
import { getLogoPhotoUrl } from "../../utils/helperPhoto.js";

const menuItems = [
  { key: "dashboard", label: "Главная" },
  {
    key: "catalogs",
    label: "Справочники",
    children: [
      { key: "cities", label: "Города" },
      { key: "floors", label: "Этажи" },
      { key: "roomTypes", label: "Типы номеров" },
      { key: "additionalServices", label: "Доп. услуги / Оснащение" },
      { key: "photos", label: "Фотографии" }
    ],
  },
  {
    key: "hotel",
    label: "Гостиница",
    children: [
      { key: "rooms", label: "Номера" },
      { key: "roomEquipment", label: "Оснащение номеров" },
      { key: "cleaningSchedule", label: "График уборки" },
    ],
  },
  {
    key: "people",
    label: "Люди и доступ",
    children: [
      { key: "persons", label: "Физические лица" },
      { key: "clients", label: "Клиенты" },
      { key: "employees", label: "Сотрудники" },
      { key: "users", label: "Пользователи" },
      { key: "profile", label: "Профиль" }
    ],
  },
  {
    key: "services",
    label: "Сервис",
    children: [
      { key: "bookingsAll", label: "Все бронирования" },
      { key: "bookingsCreate", label: "Создать бронирование" },
      { key: "bookingsCheckIn", label: "Заселить по бронированию" },
      { key: "staysAll", label: "Все проживания" },
      { key: "staysCheckIn", label: "Заселить клиента" },
      { key: "staysCheckout", label: "Выселить клиента" },
    ]
  },
  // {
  //   key: "bookings",
  //   label: "Бронирования",
  //   children: [
  //     { key: "bookingsAll", label: "Все бронирования" },
  //     { key: "bookingsCreate", label: "Создать бронирование" },
  //     { key: "bookingsCheckIn", label: "Заселить по бронированию" },
  //   ],
  // },
  // {
  //   key: "stays",
  //   label: "Заселения",
  //   children: [
  //     { key: "staysAll", label: "Все проживания" },
  //     { key: "staysCheckIn", label: "Заселить клиента" },
  //     { key: "staysCheckout", label: "Выселить клиента" },
  //   ],
  // },
  {
    key: "invoices",
    label: "Счета и отчёты",
    children: [
      { key: "invoicesAll", label: "Все счета" },
      { key: "reportsQuarter", label: "Отчет за квартал" },
    ],
  },
  // {
  //   key: "cleaning",
  //   label: "Уборка",
  //   children: [{ key: "cleaningSchedule", label: "График уборки" }],
  // },
  // {
  //   key: "reports",
  //   label: "Отчеты",
  //   children: [{ key: "reportsQuarter", label: "Отчет за квартал" }],
  // },
  // {
  //   key: "photos",
  //   label: "Фотографии",
  //   children: [{ key: "photos", label: "Фотографии" }],
  // },
  // {
  //   key: "settings",
  //   label: "Настройки",
  //   children: [{ key: "profile", label: "Профиль" }],
  // },
];

export default function Sidebar({ selectedKey, onSelect, username, role }) {
  return (
    <Sider width={290} className="app-sidebar">
      <div className="sidebar-logo">
        <Title level={4} className="sidebar-logo-title">
          <Image
            width={70}
            height={70}
            src={getLogoPhotoUrl()}
            alt="Логотип"
            preview={false}
            />
             - Отель
        </Title>
      </div>

      <Menu
        mode="inline"
        className="sidebar-menu scrollbar"
        selectedKeys={[selectedKey]}
        defaultOpenKeys={[
          "catalogs",
          "hotel",
          "people",
          "services",
          // "bookings",
          // "stays",
          "invoices",
          // "cleaning",
          // "reports",
        ]}
        items={menuItems}
        onClick={({ key }) => onSelect(key)}
      />
    </Sider>
  );
}
