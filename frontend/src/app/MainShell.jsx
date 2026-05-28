import { useMemo, useState } from "react";
import { Layout } from "antd";
import AppHeader from "../components/layout/Header.jsx";
import Sidebar from "../components/layout/Sidebar.jsx";
import DashboardPage from "../pages/DashboardPage.jsx";
import CatalogsPage from "../pages/CatalogsPage.jsx";
import RoomsPage from "../pages/RoomsPage.jsx";
import RoomDetailPage from "../pages/RoomDetailPage.jsx";
import PeopleAccessPage from "../pages/PeopleAccessPage.jsx";
import BookingsPage from "../pages/BookingsPage.jsx";
import StaysPage from "../pages/StaysPage.jsx";
import StaysDetailPage from "../pages/StaysDetailPage.jsx";
import InvoicesPage from "../pages/InvoicesPage.jsx";
import CleaningPage from "../pages/CleaningPage.jsx";
import ReportsPage from "../pages/ReportsPage.jsx";
import PhotosPage from "../pages/PhotosPage.jsx";
import ProfilePage from "../pages/ProfilePage.jsx";
import { useAuth } from "./AuthProvider.jsx";

const { Content } = Layout;

const PAGE_BY_MENU_KEY = {
  dashboard: DashboardPage,
  cities: CatalogsPage,
  floors: CatalogsPage,
  roomTypes: CatalogsPage,
  additionalServices: CatalogsPage,
  rooms: RoomsPage,
  roomDetail: RoomDetailPage,
  roomEquipment: RoomsPage,
  persons: PeopleAccessPage,
  clients: PeopleAccessPage,
  employees: PeopleAccessPage,
  users: PeopleAccessPage,
  bookingsAll: BookingsPage,
  bookingsCreate: BookingsPage,
  bookingsCheckIn: BookingsPage,
  staysAll: StaysPage,
  staysCheckIn: StaysPage,
  staysCheckout: StaysPage,
  staysDetail: StaysDetailPage,
  invoicesAll: InvoicesPage,
  cleaningSchedule: CleaningPage,
  reportsQuarter: ReportsPage,
  photos: PhotosPage,
  profile: ProfilePage,
};

const TITLE_BY_MENU_KEY = {
  dashboard: "Главная панель",
  cities: "Города",
  floors: "Этажи",
  roomTypes: "Типы номеров",
  additionalServices: "Доп. услуги / Оснащение",
  rooms: "Номера",
  roomDetail: "Детали номера",
  roomEquipment: "Оснащение номеров",
  persons: "Физические лица",
  clients: "Клиенты",
  employees: "Сотрудники",
  users: "Пользователи",
  bookingsAll: "Все бронирования",
  bookingsCreate: "Создать бронирование",
  bookingsCheckIn: "Заселить по бронированию",
  staysAll: "Все проживания",
  staysCheckIn: "Заселить клиента",
  staysCheckout: "Выселить клиента",
  staysDetail: "Детали проживания",
  invoicesAll: "Все счета",
  cleaningSchedule: "График уборки",
  reportsQuarter: "Отчет за квартал",
  photos: "Фотографии",
  profile: "Профиль",
};

export default function MainShell() {
  const { user, logout } = useAuth();
  const [selectedKey, setSelectedKey] = useState("dashboard");
  const [refreshToken, setRefreshToken] = useState(0);
  const [navigationState, setNavigationState] = useState(null);

  function handleNavigateSection(nextKey, payload = null) {
    setSelectedKey(nextKey);
    setNavigationState(
      payload
        ? {
            key: nextKey,
            payload,
            ts: Date.now(),
          }
        : null
    );
  }

  const PageComponent = useMemo(() => PAGE_BY_MENU_KEY[selectedKey] ?? DashboardPage, [selectedKey]);
  const pageTitle = TITLE_BY_MENU_KEY[selectedKey] ?? "Отель - система управления";

  return (
    <Layout className="app-layout">
      <Sidebar
        selectedKey={selectedKey}
        onSelect={(key) => handleNavigateSection(key)}
        username={user?.username}
        role={user?.role}
      />

      <Layout className="app-main-layout">
        <AppHeader
          title={pageTitle}
          username={user?.username}
          role={user?.role}
          onLogout={logout}
          onSettleClient={() => handleNavigateSection("staysCheckIn")}
          onRefresh={() => setRefreshToken((value) => value + 1)}
        />

        <Content className="app-main-content">
          <PageComponent
            selectedKey={selectedKey}
            refreshToken={refreshToken}
            onNavigateSection={handleNavigateSection}
            navigationState={navigationState}
          />
        </Content>
      </Layout>
    </Layout>
  );
}
