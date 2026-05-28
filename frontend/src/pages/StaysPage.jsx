import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Spin,
  Steps,
  Table,
  Tag,
  Upload,
  Typography,
  message,
} from "antd";
import dayjs from "dayjs";
import RoomMap from "../components/rooms/RoomMap.jsx";
import { getClients, createClient } from "../api/clientsApi.js";
import { getRooms, getAvailability } from "../api/roomsApi.js";
import { getBookings } from "../api/bookingsApi.js";
import { checkInStay, checkoutStay, getStays } from "../api/staysApi.js";
import { getAdditionalServices } from "../api/additionalServicesApi.js";
import { getCities } from "../api/citiesApi.js";
import { createPerson, uploadPersonPhoto } from "../api/personsApi.js";
import { createRoomService } from "../api/roomServicesApi.js";
import { getInvoices, updateInvoice } from "../api/invoicesApi.js";
import { getBookedRoomIdsForDate, getTodayIso } from "../utils/bookingUtils.js";
import { buildRoomCard } from "../utils/roomMapUtils.js";
import {
  getRoomBookingsNextTwoMonths,
  getRoomStaysNextTwoMonths,
  mapBookingRows,
  mapStayRows,
} from "../utils/staysUtils.js";

const { Text, Title } = Typography;

const GUEST_TYPE_MAIN = "Основной гость";
const GUEST_TYPE_ADDITIONAL = "Дополнительный гость";
const STAY_STATUS_ACTIVE = "Проживает";
const STEP_TITLES = [
  "Выбор номера",
  "Основной гость",
  "Дополнительные гости",
  "Детали проживания",
  "Подтверждение",
];
const CHECKOUT_STEP_TITLES = [
  "Карта номеров",
  "Выбор проживающего",
  "Детали выселения",
  "Счет",
];

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

function fullName(person) {
  if (!person) return "Без ФО";
  return [person.last_name, person.first_name, person.middle_name]
    .filter(Boolean)
    .join(" ");
}

function formatClientLabel(client) {
  if (!client) return "Клиент не указан";
  const city = client.city?.name ? `, ${client.city.name}` : "";
  return `${fullName(client.person)}${city}`;
}

function formatPrice(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function formatBookingLabel(booking) {
  return `Бронь №${booking.id} • №${booking.room?.number} • ${booking.date_from} - ${booking.date_to}`;
}


function roomStatusText(status) {
  if (status === "free") return "Свободен";
  if (status === "partial") return "Частично занят";
  if (status === "occupied") return "Занято";
  return "Не активен";
}

function roomStatusColor(status) {
  if (status === "free") return "green";
  if (status === "partial") return "gold";
  if (status === "occupied") return "red";
  return "default";
}

function resolvePhotoUrl(url) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${API_BASE_URL}${url}`;
}

function toDaysCount(fromDate, toDate) {
  if (!fromDate || !toDate) return 1;
  const diff = dayjs(toDate).diff(dayjs(fromDate), "day");
  return diff > 0 ? diff : 1;
}

export default function StaysPage({ selectedKey, onNavigateSection, navigationState }) {
  const [guestForm] = Form.useForm();
  const lastHandledCheckoutNavigationRef = useRef(null);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeStep, setActiveStep] = useState(0);

  const [rooms, setRooms] = useState([]);
  const [clients, setClients] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [stays, setStays] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [cities, setCities] = useState([]);
  const [additionalServices, setAdditionalServices] = useState([]);
  const [availability, setAvailability] = useState(null);

  const [createdStay, setCreatedStay] = useState(null);
  const [checkoutInvoice, setCheckoutInvoice] = useState(null);
  const [invoiceStatusDraft, setInvoiceStatusDraft] = useState(null);
  const [savingInvoiceStatus, setSavingInvoiceStatus] = useState(false);

  const [isGuestModalOpen, setIsGuestModalOpen] = useState(false);
  const [guestTarget, setGuestTarget] = useState("main");
  const [guestPhotoFileList, setGuestPhotoFileList] = useState([]);

  const [filters, setFilters] = useState({
    floorId: "all",
    roomTypeId: "all",
    capacity: "all",
    priceMin: null,
    priceMax: null,
  });
  const [stayListFilters, setStayListFilters] = useState({
    stayId: "",
    status: "all",
    roomNumber: "",
    guestName: "",
    cityName: "",
    sortDate: "desc",
  });

  const [draft, setDraft] = useState({
    room_id: null,
    main_client_id: null,
    additional_client_ids: [],
    booking_id: null,
    check_in_date: dayjs(),
    planned_check_out_date: dayjs().add(1, "day"),
    additional_service_ids: [],
    comment: "",
  });
  const [checkoutTab, setCheckoutTab] = useState("1");
  const [checkoutSearch, setCheckoutSearch] = useState({
    fio: "",
    city: "",
    stayId: "",
  });
  const [checkoutDraft, setCheckoutDraft] = useState({
    room_id: null,
    resident_key: null,
    stay_id: null,
    actual_check_out_date: dayjs(),
    target_status: "Выселен",
  });

  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === draft.room_id) ?? null,
    [rooms, draft.room_id]
  );

  const clientOptions = useMemo(
    () =>
      clients.map((client) => ({
        value: client.id,
        label: formatClientLabel(client),
        searchText: `${fullName(client.person)} ${client.city?.name ?? ""}`,
      })),
    [clients]
  );

  const activeBookings = useMemo(
    () => bookings.filter((booking) => ["Создано", "Подтверждено"].includes(booking.status)),
    [bookings]
  );

  const filteredBookings = useMemo(
    () =>
      activeBookings.filter((booking) => {
        if (draft.room_id && booking.room_id !== draft.room_id) return false;
        return true;
      }),
    [activeBookings, draft.room_id]
  );

  const bookingOptions = useMemo(
    () =>
      filteredBookings.map((booking) => ({
        value: booking.id,
        label: formatBookingLabel(booking),
        searchText: `${booking.id} ${booking.room?.number ?? ""}`,
      })),
    [filteredBookings]
  );

  const activeStays = useMemo(
    () => stays.filter((stay) => stay.status === STAY_STATUS_ACTIVE),
    [stays]
  );
  const stayStatusOptions = useMemo(() => {
    const statuses = Array.from(new Set(stays.map((stay) => stay.status).filter(Boolean)));
    return [{ value: "all", label: "Все статусы" }, ...statuses.map((status) => ({ value: status, label: status }))];
  }, [stays]);
  const filteredStaysForList = useMemo(() => {
    const stayIdFilter = stayListFilters.stayId.trim();
    const roomFilter = stayListFilters.roomNumber.trim().toLowerCase();
    const guestFilter = stayListFilters.guestName.trim().toLowerCase();
    const cityFilter = stayListFilters.cityName.trim().toLowerCase();

    const filtered = stays.filter((stay) => {
      if (stayIdFilter && String(stay.id) !== stayIdFilter) return false;
      if (stayListFilters.status !== "all" && stay.status !== stayListFilters.status) return false;
      const roomNumber = String(stay.room?.number ?? "").toLowerCase();
      if (roomFilter && !roomNumber.includes(roomFilter)) return false;
      const guestName = fullName(stay.main_guest?.person).toLowerCase();
      if (guestFilter && !guestName.includes(guestFilter)) return false;
      const cityName = String(stay.main_guest?.city?.name ?? "").toLowerCase();
      if (cityFilter && !cityName.includes(cityFilter)) return false;
      return true;
    });

    return filtered.sort((a, b) => {
      const left = dayjs(a.check_in_date).valueOf();
      const right = dayjs(b.check_in_date).valueOf();
      return stayListFilters.sortDate === "asc" ? left - right : right - left;
    });
  }, [stays, stayListFilters]);

  const availabilityByRoomId = useMemo(() => {
    const map = new Map();
    for (const item of availability?.rooms ?? []) {
      map.set(item.room.id, item);
    }
    return map;
  }, [availability]);

  const checkoutTargetDateIso = useMemo(
    () => checkoutDraft.actual_check_out_date?.format("YYYY-MM-DD") ?? getTodayIso(),
    [checkoutDraft.actual_check_out_date]
  );

  const bookedRoomIdsToday = useMemo(
    () => getBookedRoomIdsForDate(bookings, getTodayIso()),
    [bookings]
  );
  const bookedRoomIdsCheckoutDate = useMemo(
    () => getBookedRoomIdsForDate(bookings, checkoutTargetDateIso),
    [bookings, checkoutTargetDateIso]
  );

  const roomCards = useMemo(
    () =>
      rooms.map((room) =>
        buildRoomCard({
          room,
          availabilityItem: availabilityByRoomId.get(room.id),
          isBookedToday: bookedRoomIdsToday.has(room.id),
        })
      ),
    [rooms, availabilityByRoomId, bookedRoomIdsToday]
  );

  const floorOptions = useMemo(() => {
    const map = new Map();
    for (const room of rooms) {
      if (room.floor?.id) {
        map.set(room.floor.id, { value: room.floor.id, label: `${room.floor.number} этаж` });
      }
    }
    return [{ value: "all", label: "Все этажи" }, ...Array.from(map.values())];
  }, [rooms]);

  const roomTypeOptions = useMemo(() => {
    const map = new Map();
    for (const room of rooms) {
      if (room.room_type?.id) {
        map.set(room.room_type.id, { value: room.room_type.id, label: room.room_type.name });
      }
    }
    return [{ value: "all", label: "Все типы" }, ...Array.from(map.values())];
  }, [rooms]);

  const capacityOptions = useMemo(() => {
    const values = new Set(rooms.map((room) => room.capacity));
    return [
      { value: "all", label: "Вместимость любая" },
      ...Array.from(values)
        .sort((a, b) => a - b)
        .map((value) => ({ value, label: `${value} мест` })),
    ];
  }, [rooms]);

  const filteredRoomCards = useMemo(
    () =>
      roomCards.filter((roomCard) => {
        if (filters.floorId !== "all") {
          const room = rooms.find((item) => item.id === roomCard.id);
          if (room?.floor_id !== filters.floorId) return false;
        }
        if (filters.roomTypeId !== "all") {
          const room = rooms.find((item) => item.id === roomCard.id);
          if (room?.room_type_id !== filters.roomTypeId) return false;
        }
        if (filters.capacity !== "all" && roomCard.capacity !== filters.capacity) return false;
        if (filters.priceMin !== null && Number(roomCard.dailyPrice) < Number(filters.priceMin)) {
          return false;
        }
        if (filters.priceMax !== null && Number(roomCard.dailyPrice) > Number(filters.priceMax)) {
          return false;
        }
        return true;
      }),
    [roomCards, filters, rooms]
  );

  const selectedRoomCard = useMemo(
    () => roomCards.find((room) => room.id === draft.room_id) ?? null,
    [roomCards, draft.room_id]
  );
  const selectedRoomUpcomingStays = useMemo(
    () => mapStayRows(getRoomStaysNextTwoMonths(stays, draft.room_id)),
    [stays, draft.room_id]
  );
  const selectedRoomUpcomingBookings = useMemo(
    () => mapBookingRows(getRoomBookingsNextTwoMonths(bookings, draft.room_id)),
    [bookings, draft.room_id]
  );

  const selectedRoomPhoto = useMemo(() => {
    if (!selectedRoom?.photos?.length) return null;
    const mainPhoto = selectedRoom.photos.find((photo) => photo.is_main) ?? selectedRoom.photos[0];
    return resolvePhotoUrl(mainPhoto?.url);
  }, [selectedRoom]);

  const nightsCount = toDaysCount(draft.check_in_date, draft.planned_check_out_date);
  const preliminaryCost = Number(selectedRoom?.daily_price ?? 0) * nightsCount;

  const selectedAdditionalServices = useMemo(() => {
    const map = new Map(additionalServices.map((service) => [service.id, service]));
    return draft.additional_service_ids
      .map((id) => map.get(id))
      .filter(Boolean);
  }, [draft.additional_service_ids, additionalServices]);

  const selectedAdditionalServicesCost = selectedAdditionalServices.reduce(
    (acc, service) => acc + Number(service.price ?? 0),
    0
  );

  const checkoutRoomCards = useMemo(
    () =>
      rooms
        .filter((room) => room.is_active)
        .map((room) =>
          buildRoomCard({
            room,
            availabilityItem: availabilityByRoomId.get(room.id),
            isBookedToday: bookedRoomIdsCheckoutDate.has(room.id),
          })
        ),
    [rooms, availabilityByRoomId, bookedRoomIdsCheckoutDate]
  );

  const selectedCheckoutRoom = useMemo(
    () => rooms.find((room) => room.id === checkoutDraft.room_id) ?? null,
    [rooms, checkoutDraft.room_id]
  );
  const residentsInSelectedRoom = useMemo(() => {
    if (!checkoutDraft.room_id) return [];
    return activeStays
      .filter((stay) => stay.room_id === checkoutDraft.room_id)
      .flatMap((stay) =>
        (stay.guests ?? []).map((guest) => ({
          key: `${stay.id}-${guest.client_id}`,
          stay_id: stay.id,
          client_id: guest.client_id,
          guest_type: guest.guest_type,
          status: stay.status,
          check_in_date: stay.check_in_date,
          planned_check_out_date: stay.planned_check_out_date,
          actual_check_out_date: stay.actual_check_out_date,
          client_name: fullName(guest.client?.person),
          city_name: guest.client?.city?.name ?? "Не указан",
        }))
      );
  }, [activeStays, checkoutDraft.room_id]);

  const filteredResidentsInRoom = useMemo(() => {
    const fio = checkoutSearch.fio.trim().toLowerCase();
    const city = checkoutSearch.city.trim().toLowerCase();
    const stayId = checkoutSearch.stayId.trim();
    return residentsInSelectedRoom.filter((item) => {
      if (fio && !item.client_name.toLowerCase().includes(fio)) return false;
      if (city && !item.city_name.toLowerCase().includes(city)) return false;
      if (stayId && String(item.stay_id) !== stayId) return false;
      return true;
    });
  }, [residentsInSelectedRoom, checkoutSearch]);

  const selectedCheckoutStay = useMemo(
    () => activeStays.find((stay) => stay.id === checkoutDraft.stay_id) ?? null,
    [activeStays, checkoutDraft.stay_id]
  );

  const checkoutDaysCount = useMemo(() => {
    if (!selectedCheckoutStay) return 0;
    return toDaysCount(selectedCheckoutStay.check_in_date, checkoutDraft.actual_check_out_date);
  }, [selectedCheckoutStay, checkoutDraft.actual_check_out_date]);

  const checkoutServicesTotal = useMemo(() => {
    if (!selectedCheckoutStay?.room?.room_services?.length) return 0;
    return selectedCheckoutStay.room.room_services.reduce(
      (acc, item) =>
        acc + Number(item.quantity ?? 0) * Number(item.service?.price ?? 0),
      0
    );
  }, [selectedCheckoutStay]);

  const checkoutBaseTotal = useMemo(() => {
    if (!selectedCheckoutStay) return 0;
    return Number(selectedCheckoutStay.price_per_day ?? 0) * checkoutDaysCount;
  }, [selectedCheckoutStay, checkoutDaysCount]);

  const checkoutTotalPreview = checkoutBaseTotal + checkoutServicesTotal;
  const invoicesByStayId = useMemo(() => {
    const map = new Map();
    for (const invoice of invoices) {
      map.set(invoice.stay_id, invoice);
    }
    return map;
  }, [invoices]);

  function getStayPreviewTotal(stay) {
    const invoice = invoicesByStayId.get(stay.id);
    if (invoice) return Number(invoice.total_amount ?? 0);

    const baseDays = toDaysCount(dayjs(stay.check_in_date), dayjs(stay.planned_check_out_date ?? stay.check_in_date));
    const baseAmount = Number(stay.price_per_day ?? 0) * baseDays;
    const servicesAmount = (stay.room?.room_services ?? []).reduce(
      (acc, item) => acc + Number(item.quantity ?? 0) * Number(item.service?.price ?? 0),
      0
    );
    return baseAmount + servicesAmount;
  }
  const checkoutRoomUpcomingStays = useMemo(
    () => mapStayRows(getRoomStaysNextTwoMonths(stays, checkoutDraft.room_id)),
    [stays, checkoutDraft.room_id]
  );
  const checkoutRoomUpcomingBookings = useMemo(
    () => mapBookingRows(getRoomBookingsNextTwoMonths(bookings, checkoutDraft.room_id)),
    [bookings, checkoutDraft.room_id]
  );

  const upcomingStaysColumns = [
    { title: "ID", dataIndex: "id", key: "id", width: 70 },
    { title: "Заезд", dataIndex: "check_in_date", key: "check_in_date", width: 120 },
    {
      title: "План выезда",
      dataIndex: "planned_check_out_date",
      key: "planned_check_out_date",
      width: 120,
      render: (value) => value ?? "?",
    },
    {
      title: "Факт выезда",
      dataIndex: "actual_check_out_date",
      key: "actual_check_out_date",
      width: 120,
      render: (value) => value ?? "?",
    },
    { title: "Плательщик", dataIndex: "main_guest_name", key: "main_guest_name" },
    {
      title: "Статус",
      dataIndex: "status",
      key: "status",
      width: 130,
      render: (value) => <Tag>{value}</Tag>,
    },
  ];

  const upcomingBookingsColumns = [
    { title: "ID", dataIndex: "id", key: "id", width: 70 },
    { title: "С", dataIndex: "date_from", key: "date_from", width: 120 },
    { title: "По", dataIndex: "date_to", key: "date_to", width: 120 },
    { title: "Клиент", dataIndex: "main_client_name", key: "main_client_name" },
    { title: "Гостей", dataIndex: "guest_count", key: "guest_count", width: 90 },
    {
      title: "Статус",
      dataIndex: "status",
      key: "status",
      width: 130,
      render: (value) => <Tag>{value}</Tag>,
    },
  ];

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [roomsData, clientsData, bookingsData, staysData, invoicesData, citiesData, servicesData] =
          await Promise.all([
            getRooms({ limit: 500, offset: 0 }),
            getClients({ limit: 500, offset: 0 }),
            getBookings({ limit: 500, offset: 0 }),
            getStays({ limit: 500, offset: 0 }),
            getInvoices({ limit: 500, offset: 0 }),
            getCities({ limit: 500, offset: 0 }),
            getAdditionalServices({ limit: 500, offset: 0 }),
          ]);
        setRooms(roomsData);
        setClients(clientsData);
        setBookings(bookingsData);
        setStays(staysData);
        setInvoices(invoicesData);
        setCities(citiesData);
        setAdditionalServices(servicesData.filter((service) => service.is_active));
      } catch (error) {
        message.error("Не удалось загрузить данные");
      } finally {
        setLoading(false);
      }
    };

    if (["staysCheckIn", "staysCheckout", "staysAll"].includes(selectedKey)) {
      loadData();
    }
  }, [selectedKey]);

  useEffect(() => {
    const loadAvailability = async () => {
      if (!["staysCheckIn", "staysCheckout"].includes(selectedKey)) return;
      try {
        const targetDate =
          selectedKey === "staysCheckout"
            ? checkoutTargetDateIso
            : draft.check_in_date.format("YYYY-MM-DD");
        const data = await getAvailability(targetDate);
        setAvailability(data);
      } catch (error) {
        setAvailability(null);
      }
    };
    loadAvailability();
  }, [selectedKey, draft.check_in_date, checkoutTargetDateIso]);

  useEffect(() => {
    if (selectedKey !== "staysCheckout") return;
    if (!navigationState || navigationState.key !== "staysCheckout") return;

    const prefillStayId = navigationState.payload?.stayId;
    if (!prefillStayId) return;

    const navigationMarker =
      navigationState.ts ?? `${prefillStayId}:${navigationState.payload?.roomId ?? "none"}`;
    if (lastHandledCheckoutNavigationRef.current === navigationMarker) return;

    const stay = stays.find((item) => item.id === prefillStayId);
    if (!stay) return;
    const roomId = navigationState.payload?.roomId ?? stay.room_id;
    const firstGuest = stay.guests?.[0];
    const residentKey = firstGuest ? `${stay.id}-${firstGuest.client_id}` : null;

    setCheckoutInvoice(null);
    setInvoiceStatusDraft(null);
    setCheckoutDraft((prev) => ({
      ...prev,
      room_id: roomId,
      stay_id: stay.id,
      resident_key: residentKey,
    }));
    setCheckoutTab("2");
    lastHandledCheckoutNavigationRef.current = navigationMarker;
  }, [selectedKey, navigationState, stays]);

  const handleSelectRoom = (roomCard) => {
    setDraft((prev) => ({ ...prev, room_id: roomCard.id }));
  };
  const handleSelectCheckoutRoom = (roomCard) => {
    setCheckoutInvoice(null);
    setInvoiceStatusDraft(null);
    setCheckoutDraft((prev) => ({
      ...prev,
      room_id: roomCard.id,
      resident_key: null,
      stay_id: null,
    }));
  };

  const handleSelectResident = (resident) => {
    setCheckoutInvoice(null);
    setInvoiceStatusDraft(null);
    setCheckoutDraft((prev) => ({
      ...prev,
      resident_key: resident.key,
      stay_id: resident.stay_id,
    }));
  };

  const canMoveCheckoutTab = (targetTab) => {
    if (targetTab <= 1) return true;
    if (!checkoutDraft.room_id) {
      message.warning("Выберите номер на карте");
      return false;
    }
    if (targetTab <= 2) return true;
    if (!checkoutDraft.stay_id) {
      message.warning("Выберите проживающего в номере");
      return false;
    }
    if (targetTab <= 3) return true;
    if (!checkoutDraft.actual_check_out_date) {
      message.warning("Укажите дату выселения");
      return false;
    }
    if (!selectedCheckoutStay) {
      message.warning("Не удалось найти выбранное проживание");
      return false;
    }
    if (checkoutDraft.actual_check_out_date.isBefore(dayjs(selectedCheckoutStay.check_in_date), "day")) {
      message.warning("Дата выселения не может быть раньше даты заезда");
      return false;
    }
    if (!checkoutInvoice) {
      message.warning("Сначала подтвердите выселение");
      return false;
    }
    return true;
  };

  const handleCheckoutStepChange = (index) => {
    const targetTab = index + 1;
    if (!canMoveCheckoutTab(targetTab)) return;
    setCheckoutTab(String(targetTab));
  };

  const validateStep = (stepIndex) => {
    if (stepIndex === 0 && !draft.room_id) {
      message.warning("Выберите номер для проживания");
      return false;
    }
    if (stepIndex === 1 && !draft.main_client_id) {
      message.warning("Выберите основного гостя");
      return false;
    }
    if (
      stepIndex === 2 &&
      draft.additional_client_ids.includes(draft.main_client_id)
    ) {
      message.warning("Основной гость не должен дублироваться в дополнительных");
      return false;
    }
    if (stepIndex === 3) {
      if (!draft.check_in_date || !draft.planned_check_out_date) {
        message.warning("Укажите даты проживания");
        return false;
      }
      if (draft.planned_check_out_date.isBefore(draft.check_in_date, "day")) {
        message.warning("Дата выезда не может быть раньше даты заезда");
        return false;
      }
    }
    return true;
  };

  const handleNextStep = () => {
    if (!validateStep(activeStep)) return;
    setActiveStep((prev) => Math.min(prev + 1, STEP_TITLES.length - 1));
  };

  const handlePrevStep = () => {
    setActiveStep((prev) => Math.max(prev - 1, 0));
  };

  const handleOpenCreateGuest = (target) => {
    setGuestTarget(target);
    guestForm.resetFields();
    setGuestPhotoFileList([]);
    setIsGuestModalOpen(true);
  };

  const handleCreateGuest = async (values) => {
    setSubmitting(true);
    try {
      const person = await createPerson({
        last_name: values.last_name,
        first_name: values.first_name,
        middle_name: values.middle_name || null,
        passport_number: values.passport_number,
        phone: values.phone,
      });

      const uploadedPhoto = guestPhotoFileList?.[0]?.originFileObj;
      if (uploadedPhoto) {
        await uploadPersonPhoto(person.id, uploadedPhoto, {
          is_main: true,
          description: values.photo_description || null,
        });
      }

      const client = await createClient({
        person_id: person.id,
        city_id: values.city_id,
      });

      const clientsData = await getClients({ limit: 500, offset: 0 });
      setClients(clientsData);

      if (guestTarget === "main") {
        setDraft((prev) => ({ ...prev, main_client_id: client.id }));
      } else {
        setDraft((prev) => ({
          ...prev,
          additional_client_ids: Array.from(new Set([...prev.additional_client_ids, client.id])),
        }));
      }

      setIsGuestModalOpen(false);
      setGuestPhotoFileList([]);
      message.success("Гость успешно создан");
    } catch (error) {
      const detail = error?.response?.data?.detail ?? "Не удалось создать гостя";
      message.error(detail);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckInSubmit = async () => {
    if (!validateStep(0) || !validateStep(1) || !validateStep(2) || !validateStep(3)) {
      return;
    }
    setSubmitting(true);
    try {
      const additionalIds = draft.additional_client_ids.filter(
        (id) => id !== draft.main_client_id
      );
      const guests = [
        { client_id: draft.main_client_id, guest_type: GUEST_TYPE_MAIN },
        ...additionalIds.map((clientId) => ({
          client_id: clientId,
          guest_type: GUEST_TYPE_ADDITIONAL,
        })),
      ];
      const payload = {
        room_id: draft.room_id,
        booking_id: draft.booking_id ?? null,
        check_in_date: draft.check_in_date.format("YYYY-MM-DD"),
        planned_check_out_date: draft.planned_check_out_date
          ? draft.planned_check_out_date.format("YYYY-MM-DD")
          : null,
        comment: draft.comment?.trim() || null,
        guests,
      };


      if (selectedRoom && draft.additional_service_ids.length > 0) {
        const existingServiceIds = new Set(
          (selectedRoom.room_services ?? []).map((item) => item.service_id)
        );
        for (const serviceId of draft.additional_service_ids) {
          if (existingServiceIds.has(serviceId)) continue;
          try {
            await createRoomService({
              room_id: selectedRoom.id,
              service_id: serviceId,
              quantity: 1,
              comment: "Добавлено при заселении",
            });
          } catch {

          }
        }
      }

      const created = await checkInStay(payload);
      setCreatedStay(created);
      message.success(`Заселение №${created.id} успешно создано`);
      setActiveStep(0);
      setDraft({
        room_id: null,
        main_client_id: null,
        additional_client_ids: [],
        booking_id: null,
        check_in_date: dayjs(),
        planned_check_out_date: dayjs().add(1, "day"),
        additional_service_ids: [],
        comment: "",
      });
    } catch (error) {
      const detail = error?.response?.data?.detail ?? "Не удалось заселить клиента";
      message.error(detail);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckout = async () => {
    if (!checkoutDraft.stay_id) {
      message.warning("Выберите проживание для выселения");
      return;
    }
    if (!checkoutDraft.actual_check_out_date) {
      message.warning("Укажите дату выселения");
      return;
    }
    if (!selectedCheckoutStay) {
      message.warning("Не удалось найти выбранное проживание");
      return;
    }
    if (checkoutDraft.target_status !== "Выселен") {
      message.warning("Через API выселения доступен только статус «Выселен»");
      return;
    }
    if (checkoutDraft.actual_check_out_date.isBefore(dayjs(selectedCheckoutStay.check_in_date), "day")) {
      message.warning("Дата выселения не может быть раньше даты заезда");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        actual_check_out_date: checkoutDraft.actual_check_out_date.format("YYYY-MM-DD"),
      };
      const invoice = await checkoutStay(checkoutDraft.stay_id, payload);
      setCheckoutInvoice(invoice);
      setInvoiceStatusDraft(invoice.status);
      const [staysData, invoicesData] = await Promise.all([
        getStays({ limit: 500, offset: 0 }),
        getInvoices({ limit: 500, offset: 0 }),
      ]);
      setStays(staysData);
      setInvoices(invoicesData);
      setCheckoutTab("4");
      message.success(`Клиент выселен, создан счет №${invoice.invoice_number}`);
    } catch (error) {
      const detail = error?.response?.data?.detail ?? "Не удалось выселить клиента";
      message.error(detail);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveInvoiceStatus = async () => {
    if (!checkoutInvoice) {
      message.warning("Счёт ещё не сформирован");
      return;
    }
    if (!invoiceStatusDraft) {
      message.warning("Выберите статус счёта");
      return;
    }

    setSavingInvoiceStatus(true);
    try {
      const updated = await updateInvoice(checkoutInvoice.id, { status: invoiceStatusDraft });
      setCheckoutInvoice(updated);
      setInvoiceStatusDraft(updated.status);
      message.success("Статус счёта сохранён");
      onNavigateSection?.("invoicesAll");
    } catch (error) {
      const detail = error?.response?.data?.detail ?? "Не удалось сохранить статус счёта";
      message.error(detail);
    } finally {
      setSavingInvoiceStatus(false);
    }
  };

  const stayListColumns = [
    { title: "ID", dataIndex: "id", key: "id", width: 70 },
    {
      title: "Номер",
      key: "room",
      width: 100,
      render: (_, row) => `\u2116 ${row.room?.number ?? "\u2014"}`,
    },
    { title: "Заезд", dataIndex: "check_in_date", key: "check_in_date", width: 120 },
    {
      title: "Плановый выезд",
      dataIndex: "planned_check_out_date",
      key: "planned_check_out_date",
      width: 120,
      render: (value) => value ?? "\u2014",
    },
    {
      title: "Фактический выезд",
      dataIndex: "actual_check_out_date",
      key: "actual_check_out_date",
      width: 120,
      render: (value) => value ?? "\u2014",
    },
    {
      title: "Плательщикё",
      key: "main_guest",
      render: (_, row) => formatClientLabel(row.main_guest),
    },
    {
      title: "Город",
      key: "city",
      width: 170,
      render: (_, row) => row.main_guest?.city?.name ?? "—",
    },
    {
      title: "Гости",
      key: "guests_count",
      width: 90,
      render: (_, row) => row.guests?.length ?? 0,
    },
    {
      title: "Стоимость",
      key: "total_amount",
      width: 170,
      render: (_, row) => formatPrice(getStayPreviewTotal(row)),
    },
    {
      title: "Статус",
      dataIndex: "status",
      key: "status",
      width: 130,
      render: (value) => <Tag>{value}</Tag>,
    },
    {
      title: "Действия",
      key: "actions",
      width: 220,
      render: (_, row) => (
        <Space size={4}>
          <Button
            type="link"
            onClick={(event) => {
              event.stopPropagation();
              onNavigateSection?.("staysDetail", {
                stayId: row.id,
              });
            }}
          >
            Подробнее
          </Button>
          <Button
            type="link"
            disabled={row.status !== STAY_STATUS_ACTIVE}
            onClick={(event) => {
              event.stopPropagation();
              onNavigateSection?.("staysCheckout", {
                stayId: row.id,
                roomId: row.room_id,
              });
            }}
          >
            Выселить
          </Button>
        </Space>
      ),
    },
  ];

  if (selectedKey === "staysAll") {
    return (
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Card>
          <Space style={{ width: "100%", justifyContent: "space-between" }} wrap>
            <div>
              <Title level={3} style={{ marginBottom: 4 }}>
                Все проживания
              </Title>
            
            </div>
            <Button type="primary" onClick={() => onNavigateSection?.("staysCheckIn")}>
              Заселить клиента
            </Button>
          </Space>
        </Card>
        <Card title="Фильтры проживаний">
          <Space wrap>
            <Input
              style={{ width: 160 }}
              placeholder="ID проживания"
              value={stayListFilters.stayId}
              onChange={(event) =>
                setStayListFilters((prev) => ({ ...prev, stayId: event.target.value }))
              }
            />
            <Select
              style={{ width: 220 }}
              value={stayListFilters.status}
              options={stayStatusOptions}
              onChange={(value) =>
                setStayListFilters((prev) => ({ ...prev, status: value }))
              }
            />
            <Input
              style={{ width: 180 }}
              placeholder="Номер комнаты"
              value={stayListFilters.roomNumber}
              onChange={(event) =>
                setStayListFilters((prev) => ({ ...prev, roomNumber: event.target.value }))
              }
            />
            <Input
              style={{ width: 260 }}
              placeholder="ФИО плательщика"
              value={stayListFilters.guestName}
              onChange={(event) =>
                setStayListFilters((prev) => ({ ...prev, guestName: event.target.value }))
              }
            />
            <Input
              style={{ width: 200 }}
              placeholder="Город клиента"
              value={stayListFilters.cityName}
              onChange={(event) =>
                setStayListFilters((prev) => ({ ...prev, cityName: event.target.value }))
              }
            />
            <Select
              style={{ width: 180 }}
              value={stayListFilters.sortDate}
              options={[
                { value: "desc", label: "Дата: новые" },
                { value: "asc", label: "Дата: старые" },
              ]}
              onChange={(value) =>
                setStayListFilters((prev) => ({ ...prev, sortDate: value }))
              }
            />
            <Button
              onClick={() =>
                setStayListFilters({
                  stayId: "",
                  status: "all",
                  roomNumber: "",
                  guestName: "",
                  cityName: "",
                  sortDate: "desc",
                })
              }
            >
              Сбросить
            </Button>
          </Space>
        </Card>
        <Card>
          <Table
            rowKey="id"
            loading={loading}
            dataSource={filteredStaysForList}
            columns={stayListColumns}
            onRow={(row) => ({
              onClick: () =>
                onNavigateSection?.("staysDetail", {
                  stayId: row.id,
                }),
              style: { cursor: "pointer" },
            })}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: 1000 }}
          />
        </Card>
      </Space>
    );
  }

  if (!["staysAll", "staysCheckIn", "staysCheckout"].includes(selectedKey)) {
    return (
      <Card>
        <Title level={4}>Раздел «Заселения»</Title>
        <Text type="secondary">Подраздел не реализован.</Text>
      </Card>
    );
  }

  if (selectedKey === "staysCheckout") {
    const checkoutCurrentStep = Number(checkoutTab) - 1;
    const checkoutResidentsColumns = [
      { title: "ID проживания", dataIndex: "stay_id", key: "stay_id", width: 130 },
      { title: "Клиент", dataIndex: "client_name", key: "client_name" },
      { title: "Город", dataIndex: "city_name", key: "city_name" },
      { title: "Роль", dataIndex: "guest_type", key: "guest_type", width: 170 },
      { title: "Дата заезда", dataIndex: "check_in_date", key: "check_in_date", width: 120 },
      {
        title: "Плановый выезд",
        dataIndex: "planned_check_out_date",
        key: "planned_check_out_date",
        width: 140,
        render: (value) => value ?? "—",
      },
    ];

    return (
      <Space direction="vertical" size={16} className="checkin-wizard">
        <Card>
          <div className="checkin-step-header">
            <Title level={3} style={{ marginBottom: 4 }}>
              Выселить клиента
            </Title>
            
          </div>

          <Steps
            current={checkoutCurrentStep}
            items={CHECKOUT_STEP_TITLES.map((title) => ({ title }))}
            onChange={handleCheckoutStepChange}
            style={{ marginBottom: 20 }}
          />

          {loading ? (
            <Spin />
          ) : (
            <>
              {checkoutTab === "1" ? (
                <div className="checkin-room-layout">
                  <div className="checkin-room-main">
                    <Card className="checkin-room-grid-card">
                      <RoomMap
                        rooms={checkoutRoomCards}
                        selectedRoomId={checkoutDraft.room_id}
                        onSelectRoom={handleSelectCheckoutRoom}
                      />
                    </Card>

                    <Card title="Заселения и бронирования на ближайшие 2 месяца">
                      <Space direction="vertical" size={16} style={{ width: "100%" }}>
                        <Table
                          rowKey="key"
                          size="small"
                          columns={upcomingStaysColumns}
                          dataSource={checkoutRoomUpcomingStays}
                          pagination={{ pageSize: 5, showSizeChanger: false }}
                          locale={{ emptyText: "Нет заселений на ближайшие 2 месяца" }}
                          scroll={{ x: 800 }}
                        />
                        <Table
                          rowKey="key"
                          size="small"
                          columns={upcomingBookingsColumns}
                          dataSource={checkoutRoomUpcomingBookings}
                          pagination={{ pageSize: 5, showSizeChanger: false }}
                          locale={{ emptyText: "Нет бронирований на ближайшие 2 месяца" }}
                          scroll={{ x: 800 }}
                        />
                      </Space>
                    </Card>
                  </div>

                  <Card title="Выбранный номер">
                    {selectedCheckoutRoom ? (
                      <Space direction="vertical" style={{ width: "100%" }}>
                        <Space>
                          <Title level={2} style={{ margin: 0 }}>
                            {selectedCheckoutRoom.number}
                          </Title>
                          <Tag
                            color={roomStatusColor(
                              checkoutRoomCards.find((item) => item.id === selectedCheckoutRoom.id)?.status ??
                                "free"
                            )}
                          >
                            {roomStatusText(
                              checkoutRoomCards.find((item) => item.id === selectedCheckoutRoom.id)?.status ??
                                "free"
                            )}
                          </Tag>
                        </Space>

                        <Descriptions column={1} size="small">
                          <Descriptions.Item label="Этаж">
                            {selectedCheckoutRoom.floor?.number} этаж
                          </Descriptions.Item>
                          <Descriptions.Item label="Тип номера">
                            {selectedCheckoutRoom.room_type?.name}
                          </Descriptions.Item>
                          <Descriptions.Item label="Вместимость">
                            {selectedCheckoutRoom.capacity}
                          </Descriptions.Item>
                          <Descriptions.Item label="Телефон">
                            {selectedCheckoutRoom.phone || "Не указан"}
                          </Descriptions.Item>
                        </Descriptions>

                        <Alert
                          type={residentsInSelectedRoom.length ? "success" : "warning"}
                          showIcon
                          message={
                            residentsInSelectedRoom.length
                              ? `В номере проживают: ${residentsInSelectedRoom.length} чел.`
                              : "В номере нет активных проживающих"
                          }
                        />
                      </Space>
                    ) : (
                      <Alert type="info" showIcon message="Выберите номер на карте" />
                    )}
                  </Card>
                </div>
              ) : null}

              {checkoutTab === "2" ? (
                <Space direction="vertical" size={12} style={{ width: "100%" }}>
                  <div className="checkout-search-grid">
                    <Input
                      placeholder="Поиск по ФИО клиента"
                      value={checkoutSearch.fio}
                      onChange={(event) =>
                        setCheckoutSearch((prev) => ({ ...prev, fio: event.target.value }))
                      }
                    />
                    <Input
                      placeholder="Поиск по городу клиента"
                      value={checkoutSearch.city}
                      onChange={(event) =>
                        setCheckoutSearch((prev) => ({ ...prev, city: event.target.value }))
                      }
                    />
                    <Input
                      placeholder="Поиск по ID проживания"
                      value={checkoutSearch.stayId}
                      onChange={(event) =>
                        setCheckoutSearch((prev) => ({ ...prev, stayId: event.target.value }))
                      }
                    />
                  </div>

                  <Table
                    rowKey="key"
                    columns={checkoutResidentsColumns}
                    dataSource={filteredResidentsInRoom}
                    pagination={{ pageSize: 8, showSizeChanger: false }}
                    locale={{ emptyText: "Нет проживающих по выбранным условиям" }}
                    rowSelection={{
                      type: "radio",
                      selectedRowKeys: checkoutDraft.resident_key ? [checkoutDraft.resident_key] : [],
                      onChange: (_, rows) => {
                        if (rows?.[0]) {
                          handleSelectResident(rows[0]);
                        }
                      },
                    }}
                    onRow={(record) => ({
                      onClick: () => handleSelectResident(record),
                    })}
                    scroll={{ x: 900 }}
                  />
                </Space>
              ) : null}

              {checkoutTab === "3" ? (
                <div className="checkin-summary-grid">
                  <Card title="Детали выселения">
                    <Space direction="vertical" size={12} style={{ width: "100%" }}>
                      <DatePicker
                        value={checkoutDraft.actual_check_out_date}
                        format="DD.MM.YYYY"
                        onChange={(value) =>
                          setCheckoutDraft((prev) => ({
                            ...prev,
                            actual_check_out_date: value ?? dayjs(),
                          }))
                        }
                      />
                      <Select
                        value={checkoutDraft.target_status}
                        options={[
                          { value: "Выселен", label: "Выселен" },
                          { value: "Отменено", label: "Отменено" },
                        ]}
                        onChange={(value) =>
                          setCheckoutDraft((prev) => ({ ...prev, target_status: value }))
                        }
                      />
                      <Alert
                        type="warning"
                        showIcon
                        message="Для формирования счета поддерживается только статус Выселен"
                      />
                    </Space>
                  </Card>

                  <Card title="Информация о проживании">
                    {selectedCheckoutStay ? (
                      <Space direction="vertical" size={12} style={{ width: "100%" }}>
                        <Descriptions column={1} size="small">
                          <Descriptions.Item label="Номер">
                            №{selectedCheckoutStay.room?.number}
                          </Descriptions.Item>
                          <Descriptions.Item label="Плательщик">
                            {formatClientLabel(selectedCheckoutStay.main_guest)}
                          </Descriptions.Item>
                          <Descriptions.Item label="Заезд">
                            {selectedCheckoutStay.check_in_date}
                          </Descriptions.Item>
                          <Descriptions.Item label="Плановый выезд">
                            {selectedCheckoutStay.planned_check_out_date ?? "—"}
                          </Descriptions.Item>
                          <Descriptions.Item label="Дата выселения">
                            {checkoutDraft.actual_check_out_date?.format("YYYY-MM-DD")}
                          </Descriptions.Item>
                          <Descriptions.Item label="Дней проживания">
                            {checkoutDaysCount}
                          </Descriptions.Item>
                          <Descriptions.Item label="Цена за сутки">
                            {formatPrice(selectedCheckoutStay.price_per_day)}
                          </Descriptions.Item>
                          <Descriptions.Item label="Стоимость проживания">
                            {formatPrice(checkoutBaseTotal)}
                          </Descriptions.Item>
                          <Descriptions.Item label="Доп. услуги">
                            {formatPrice(checkoutServicesTotal)}
                          </Descriptions.Item>
                          <Descriptions.Item label="Итоговая стоимость">
                            <Text strong>{formatPrice(checkoutTotalPreview)}</Text>
                          </Descriptions.Item>
                        </Descriptions>

                        <Card size="small" title="Дополнительные гости">
                          {selectedCheckoutStay.additional_guests?.length ? (
                            <Space direction="vertical" size={4}>
                              {selectedCheckoutStay.additional_guests.map((guest) => (
                                <Text key={guest.id}>{formatClientLabel(guest)}</Text>
                              ))}
                            </Space>
                          ) : (
                            <Text type="secondary">Дополнительных гостей нет</Text>
                          )}
                        </Card>
                      </Space>
                    ) : (
                      <Alert type="info" showIcon message="Выберите проживающего на предыдущем шаге" />
                    )}
                  </Card>
                </div>
              ) : null}

              {checkoutTab === "4" ? (
                <Card title="Счет о проживании">
                  {checkoutInvoice ? (
                    <Space direction="vertical" size={12} style={{ width: "100%" }}>
                      <Alert
                        type="success"
                        showIcon
                        message={`Счет №${checkoutInvoice.invoice_number} сформирован`}
                      />
                      <Descriptions bordered column={1} size="small">
                        <Descriptions.Item label="Номер счета">
                          {checkoutInvoice.invoice_number}
                        </Descriptions.Item>
                        <Descriptions.Item label="Статус">
                          <Select
                            style={{ width: 220 }}
                            value={invoiceStatusDraft ?? checkoutInvoice.status}
                            options={[
                              { value: "Создан", label: "Создан" },
                              { value: "Оплачен", label: "Оплачен" },
                              { value: "Отменён", label: "Отменён" },
                            ]}
                            onChange={(value) => setInvoiceStatusDraft(value)}
                          />
                        </Descriptions.Item>
                        <Descriptions.Item label="Дата выставления">
                          {checkoutInvoice.issued_at}
                        </Descriptions.Item>
                        <Descriptions.Item label="Количество дней">
                          {checkoutInvoice.days_count}
                        </Descriptions.Item>
                        <Descriptions.Item label="Цена за сутки">
                          {formatPrice(checkoutInvoice.price_per_day)}
                        </Descriptions.Item>
                        <Descriptions.Item label="Итоговая сумма">
                          <Text strong>{formatPrice(checkoutInvoice.total_amount)}</Text>
                        </Descriptions.Item>
                        <Descriptions.Item label="Главный гость">
                          {formatClientLabel(checkoutInvoice.main_guest)}
                        </Descriptions.Item>
                        <Descriptions.Item label="Все проживавшие">
                          {checkoutInvoice.residents?.length
                            ? checkoutInvoice.residents.map((client) => formatClientLabel(client)).join(", ")
                            : "—"}
                        </Descriptions.Item>
                      </Descriptions>
                    </Space>
                  ) : (
                    <Alert
                      type="info"
                      showIcon
                      message="Счёт еще не сформирован Подтвердите выселение на предыдущем шаге."
                    />
                  )}
                </Card>
              ) : null}

              <div className="checkin-step-actions">
                <Button
                  onClick={() => handleCheckoutStepChange(Math.max(checkoutCurrentStep - 1, 0))}
                  disabled={checkoutCurrentStep === 0 || submitting}
                >
                  Назад
                </Button>
                {checkoutTab === "3" ? (
                  <Button type="primary" danger loading={submitting} onClick={handleCheckout}>
                    Подтвердить выселение
                  </Button>
                ) : checkoutTab === "4" ? (
                  <Button
                    type="primary"
                    loading={savingInvoiceStatus}
                    disabled={!checkoutInvoice}
                    onClick={handleSaveInvoiceStatus}
                  >
                    Сохранить счет
                  </Button>
                ) : checkoutCurrentStep < CHECKOUT_STEP_TITLES.length - 1 ? (
                  <Button
                    type="primary"
                    onClick={() =>
                      handleCheckoutStepChange(
                        Math.min(checkoutCurrentStep + 1, CHECKOUT_STEP_TITLES.length - 1)
                      )
                    }
                  >
                    Далее
                  </Button>
                ) : null}
              </div>
            </>
          )}
        </Card>
      </Space>
    );
  }
  return (
    <Space direction="vertical" size={16} className="checkin-wizard">
      <Card>
        <div className="checkin-step-header">
          <Title level={3} style={{ marginBottom: 4 }}>
            Заселить клиента
          </Title>
        </div>

        <Steps
          current={activeStep}
          items={STEP_TITLES.map((title) => ({ title }))}
          onChange={setActiveStep}
          style={{ marginBottom: 20 }}
        />

        {loading ? (
          <Spin />
        ) : (
          <>
            {activeStep === 0 ? (
              <div className="checkin-room-layout">
                <div className="checkin-room-main">
                  <div className="checkin-room-filters">
                    <Select
                      style={{ width: "100%" }}
                      value={filters.floorId}
                      options={floorOptions}
                      onChange={(value) => setFilters((prev) => ({ ...prev, floorId: value }))}
                    />
                    <Select
                      style={{ width: "100%" }}
                      value={filters.roomTypeId}
                      options={roomTypeOptions}
                      onChange={(value) => setFilters((prev) => ({ ...prev, roomTypeId: value }))}
                    />
                    <Select
                      style={{ width: "100%" }}
                      value={filters.capacity}
                      options={capacityOptions}
                      onChange={(value) => setFilters((prev) => ({ ...prev, capacity: value }))}
                    />
                    <Input
                      style={{ width: "100%" }}
                      type="number"
                      placeholder="Цена от"
                      value={filters.priceMin ?? ""}
                      onChange={(event) =>
                        setFilters((prev) => ({
                          ...prev,
                          priceMin: event.target.value ? Number(event.target.value) : null,
                        }))
                      }
                    />
                    <Input
                      style={{ width: "100%" }}
                      type="number"
                      placeholder="Цена до"
                      value={filters.priceMax ?? ""}
                      onChange={(event) =>
                        setFilters((prev) => ({
                          ...prev,
                          priceMax: event.target.value ? Number(event.target.value) : null,
                        }))
                      }
                    />
                  </div>

                  <Card className="checkin-room-grid-card">
                    <RoomMap
                      rooms={filteredRoomCards}
                      selectedRoomId={draft.room_id}
                      onSelectRoom={handleSelectRoom}
                    />
                  </Card>

                  <Card title="Заселения и бронирования на ближайшие 2 месяца">
                    <Space direction="vertical" size={16} style={{ width: "100%" }}>
                      <Table
                        rowKey="key"
                        size="small"
                        columns={upcomingStaysColumns}
                        dataSource={selectedRoomUpcomingStays}
                        loading={loading}
                        pagination={{ pageSize: 5, showSizeChanger: false }}
                        locale={{ emptyText: "Нет заселений на ближайшие 2 месяца" }}
                        scroll={{ x: 800 }}
                      />
                      <Table
                        rowKey="key"
                        size="small"
                        columns={upcomingBookingsColumns}
                        dataSource={selectedRoomUpcomingBookings}
                        loading={loading}
                        pagination={{ pageSize: 5, showSizeChanger: false }}
                        locale={{ emptyText: "Нет бронирований на ближайшие 2 месяца" }}
                        scroll={{ x: 800 }}
                      />
                    </Space>
                  </Card>
                </div>

                <Card title="Выбранный номер">
                  {selectedRoom && selectedRoomCard ? (
                    <Space direction="vertical" style={{ width: "100%" }}>
                      <Space>
                        <Title level={2} style={{ margin: 0 }}>
                          {selectedRoom.number}
                        </Title>
                        <Tag color={roomStatusColor(selectedRoomCard.status)}>
                          {roomStatusText(selectedRoomCard.status)}
                        </Tag>
                      </Space>

                      <Descriptions column={1} size="small">
                        <Descriptions.Item label="Этаж">
                          {selectedRoom.floor?.number} этаж
                        </Descriptions.Item>
                        <Descriptions.Item label="Тип номера">
                          {selectedRoom.room_type?.name}
                        </Descriptions.Item>
                        <Descriptions.Item label="Вместимость">
                          {selectedRoom.capacity}
                        </Descriptions.Item>
                        <Descriptions.Item label="Свободно мест">
                          {selectedRoomCard.freePlaces}
                        </Descriptions.Item>
                        <Descriptions.Item label="Цена за сутки">
                          {formatPrice(selectedRoom.daily_price)}
                        </Descriptions.Item>
                        <Descriptions.Item label="Телефон">
                          {selectedRoom.phone || "Не указан"}
                        </Descriptions.Item>
                        <Descriptions.Item label="Оснащение">
                          {selectedRoom.room_services?.length
                            ? selectedRoom.room_services
                                .map((item) => item.service?.name)
                                .filter(Boolean)
                                .join(", ")
                            : "Не указано"}
                        </Descriptions.Item>
                      </Descriptions>

                      {selectedRoomPhoto ? (
                        <img
                          src={selectedRoomPhoto}
                          alt={`Номер ${selectedRoom.number}`}
                          className="room-details-photo"
                        />
                      ) : (
                        <Alert type="info" showIcon message="Фото номера пока не загружено" />
                      )}
                    </Space>
                  ) : (
                    <Alert type="info" showIcon message="Выберите номер на карте" />
                  )}
                </Card>
              </div>
            ) : null}

            {activeStep === 1 ? (
              <Card title="Выбор основного гостя">
                <Space direction="vertical" size={12} style={{ width: "100%" }}>
                  <Select
                    showSearch
                    placeholder="Выберите основного гостя"
                    value={draft.main_client_id}
                    options={clientOptions}
                    optionFilterProp="searchText"
                    onChange={(value) => setDraft((prev) => ({ ...prev, main_client_id: value }))}
                  />
                  <Button onClick={() => handleOpenCreateGuest("main")}>
                    Создать нового гостя
                  </Button>
                </Space>
              </Card>
            ) : null}

            {activeStep === 2 ? (
              <Card title="Дополнительные гости">
                <Space direction="vertical" size={12} style={{ width: "100%" }}>
                  <Select
                    mode="multiple"
                    showSearch
                    placeholder="Выберите дополнительных гостей"
                    value={draft.additional_client_ids}
                    options={clientOptions}
                    optionFilterProp="searchText"
                    onChange={(value) =>
                      setDraft((prev) => ({ ...prev, additional_client_ids: value }))
                    }
                  />
                  <Button onClick={() => handleOpenCreateGuest("additional")}>
                    Создать нового гостя
                  </Button>
                </Space>
              </Card>
            ) : null}

            {activeStep === 3 ? (
              <div className="checkin-summary-grid">
                <Card title="Детали проживания">
                  <Space direction="vertical" size={12} style={{ width: "100%" }}>
                    <Space wrap>
                      <DatePicker
                        value={draft.check_in_date}
                        format="DD.MM.YYYY"
                        onChange={(value) =>
                          setDraft((prev) => ({
                            ...prev,
                            check_in_date: value ?? dayjs(),
                          }))
                        }
                      />
                      <DatePicker
                        value={draft.planned_check_out_date}
                        format="DD.MM.YYYY"
                        onChange={(value) =>
                          setDraft((prev) => ({
                            ...prev,
                            planned_check_out_date: value ?? dayjs().add(1, "day"),
                          }))
                        }
                      />
                    </Space>

                    <Select
                      allowClear
                      showSearch
                      placeholder="Связать с бронью (опционально)"
                      value={draft.booking_id}
                      options={bookingOptions}
                      optionFilterProp="searchText"
                      onChange={(value) => setDraft((prev) => ({ ...prev, booking_id: value ?? null }))}
                    />

                    <Select
                      mode="multiple"
                      placeholder="Дополнительное оснащение для проживания"
                      value={draft.additional_service_ids}
                      options={additionalServices.map((service) => ({
                        value: service.id,
                        label: `${service.name} • ${formatPrice(service.price)}`,
                      }))}
                      onChange={(value) =>
                        setDraft((prev) => ({ ...prev, additional_service_ids: value }))
                      }
                    />

                    <Input.TextArea
                      rows={3}
                      placeholder="Комментарий по проживанию"
                      value={draft.comment}
                      onChange={(event) =>
                        setDraft((prev) => ({ ...prev, comment: event.target.value }))
                      }
                    />
                  </Space>
                </Card>

                <Card title="Информация о проживании">
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="Стоимость номера">
                      {formatPrice(selectedRoom?.daily_price)}
                    </Descriptions.Item>
                    <Descriptions.Item label="Ночей">{nightsCount}</Descriptions.Item>
                    <Descriptions.Item label="Доп. оснащение">
                      {selectedAdditionalServices.length
                        ? formatPrice(selectedAdditionalServicesCost)
                        : "Не выбрано"}
                    </Descriptions.Item>
                  </Descriptions>
                  <Alert
                    style={{ marginTop: 12 }}
                    type="warning"
                    showIcon
                    message={`Предварительная стоимость: ${formatPrice(
                      preliminaryCost + selectedAdditionalServicesCost
                    )}`}
                    description="Стоимость предварительная и отображается для удобства менеджера."
                  />
                </Card>
              </div>
            ) : null}

            {activeStep === 4 ? (
              <Card title="Подтверждение заселения">
                <Descriptions column={1} bordered size="small">
                  <Descriptions.Item label="Номер">
                    {selectedRoom ? `№${selectedRoom.number}` : "Не выбран"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Основной гость">
                    {formatClientLabel(clients.find((item) => item.id === draft.main_client_id))}
                  </Descriptions.Item>
                  <Descriptions.Item label="Дополнительные гости">
                    {draft.additional_client_ids.length
                      ? draft.additional_client_ids
                          .map((id) =>
                            formatClientLabel(clients.find((item) => item.id === id))
                          )
                          .join(", ")
                      : "Нет"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Даты">
                    {draft.check_in_date.format("DD.MM.YYYY")} —{" "}
                    {draft.planned_check_out_date.format("DD.MM.YYYY")}
                  </Descriptions.Item>
                  <Descriptions.Item label="Доп. оснащение">
                    {selectedAdditionalServices.length
                      ? selectedAdditionalServices.map((item) => item.name).join(", ")
                      : "Не выбрано"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Предварительная стоимость">
                    {formatPrice(preliminaryCost + selectedAdditionalServicesCost)}
                  </Descriptions.Item>
                </Descriptions>

                <Alert
                  style={{ marginTop: 12 }}
                  type="success"
                  showIcon
                  message="Выбранное оснащение будет учтено при формировании итогового счёта."
                />
              </Card>
            ) : null}

            <div className="checkin-step-actions">
              <Button onClick={handlePrevStep} disabled={activeStep === 0}>
                Назад
              </Button>
              {activeStep < STEP_TITLES.length - 1 ? (
                <Button type="primary" onClick={handleNextStep}>
                  Далее
                </Button>
              ) : (
                <Button type="primary" loading={submitting} onClick={handleCheckInSubmit}>
                  Подтвердить заселение
                </Button>
              )}
            </div>
          </>
        )}
      </Card>

      {createdStay ? (
        <Card title="Созданное заселение">
          <Text>
            Заселение №{createdStay.id}, номер №{createdStay.room?.number}, основной гость:{" "}
            {formatClientLabel(createdStay.main_guest)}
          </Text>
        </Card>
      ) : null}

      <Modal
        title="Создать нового гостя"
        open={isGuestModalOpen}
        onCancel={() => {
          setIsGuestModalOpen(false);
          setGuestPhotoFileList([]);
        }}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={guestForm} onFinish={handleCreateGuest}>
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
          <Form.Item label="Паспорт" name="passport_number" rules={[{ required: true, message: "Введите номер паспорта" }]}>
            <Input />
          </Form.Item>
          <Form.Item label="Телефон" name="phone" rules={[{ required: true, message: "Введите номер телефона" }]}>
            <Input />
          </Form.Item>
          <Form.Item label="Фото гостя" name="photo">
            <Upload
              fileList={guestPhotoFileList}
              beforeUpload={() => false}
              maxCount={1}
              accept="image/*"
              onChange={({ fileList }) => setGuestPhotoFileList(fileList)}
            >
              <Button>Выбрать фото</Button>
            </Upload>
          </Form.Item>
          <Form.Item label="Описание фото" name="photo_description">
            <Input placeholder="Например: Портрет гостя" />
          </Form.Item>
          <Form.Item
            label="Город"
            name="city_id"
            rules={[{ required: true, message: "Выберите город" }]}
          >
            <Select
              showSearch
              options={cities.map((city) => ({
                value: city.id,
                label: city.name,
              }))}
            />
          </Form.Item>

          <Button type="primary" htmlType="submit" loading={submitting}>
            Создать гостя
          </Button>
        </Form>
      </Modal>
    </Space>
  );
}
