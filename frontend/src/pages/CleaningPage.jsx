import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Form,
  Image,
  Input,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import dayjs from "dayjs";
import {
  createCleaningSchedule,
  deleteCleaningSchedule,
  getCleaningSchedules,
  getClientRoomCleaners,
  updateCleaningSchedule,
} from "../api/cleaningApi.js";
import { getEmployees } from "../api/employeesApi.js";
import { getFloors } from "../api/floorsApi.js";
import { getClients } from "../api/clientsApi.js";
import { getRooms } from "../api/roomsApi.js";
import { getPersonPhotoUrl } from "../utils/helperPhoto.js";

const { Title, Text } = Typography;

const SCHEDULE_TYPE_REGULAR = "Основной график";
const SCHEDULE_TYPE_TEMPORARY = "Временное изменение";
const SCHEDULE_TYPE_REPLACEMENT = "Замена";

const SCHEDULE_TYPE_OPTIONS = [
  { value: SCHEDULE_TYPE_REGULAR, label: SCHEDULE_TYPE_REGULAR },
  { value: SCHEDULE_TYPE_TEMPORARY, label: SCHEDULE_TYPE_TEMPORARY },
  { value: SCHEDULE_TYPE_REPLACEMENT, label: SCHEDULE_TYPE_REPLACEMENT },
];

const WEEKDAY_LABELS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

function fullName(person) {
  if (!person) return "Не указан";
  return [person.last_name, person.first_name, person.middle_name]
    .filter(Boolean)
    .join(" ");
}

function normalizeScheduleType(value) {
  const lower = String(value ?? "").toLowerCase();
  if (lower.includes("замен")) return "replacement";
  if (lower.includes("времен")) return "temporary";
  return "regular";
}

function scheduleTypeLabel(value) {
  const normalized = normalizeScheduleType(value);
  if (normalized === "replacement") return "замена";
  if (normalized === "temporary") return "временное назначение";
  return "постоянный график";
}

function statusColorByType(value) {
  const normalized = normalizeScheduleType(value);
  if (normalized === "replacement") return "red";
  if (normalized === "temporary") return "gold";
  return "green";
}

function weekCellClassByEntries(entries) {
  if (!entries?.length) return "cleaning-week-cell";
  const hasReplacement = entries.some((item) => normalizeScheduleType(item.schedule_type) === "replacement");
  if (hasReplacement) return "cleaning-week-cell cleaning-week-cell-replacement";
  const hasTemporary = entries.some((item) => normalizeScheduleType(item.schedule_type) === "temporary");
  if (hasTemporary) return "cleaning-week-cell cleaning-week-cell-temporary";
  return "cleaning-week-cell cleaning-week-cell-regular";
}

function isDateInRange(target, start, end) {
  return start <= target && target <= end;
}

function toMonday(input) {
  const day = input.day(); // 0 - Вс, 1 - Пн, ... 6 - Сб
  const shift = day === 0 ? -6 : 1 - day;
  return input.add(shift, "day").startOf("day");
}

function selectFilterByLabel(input, option) {
  return String(option?.label ?? "")
    .toLowerCase()
    .includes(input.toLowerCase());
}

function toFloorLabel(floor) {
  return floor?.number != null ? `${floor.number} этаж` : "Этаж не указан";
}

function toRoomLabel(room) {
  return room?.number ? `№ ${room.number}` : "Номер не указан";
}

function renderPersonWithPhoto(person) {
  return (
    <div className="person-with-photo">
      <Image
        width={70}
        height={70}
        src={getPersonPhotoUrl(person)}
        className="person-photo-rect"
        preview={{}}
        alt={fullName(person)}
      />
      <span className="person-with-photo-name">{fullName(person)}</span>
    </div>
  );
}

export default function CleaningPage({ selectedKey, refreshToken }) {
  const [scheduleForm] = Form.useForm();

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [filterContextLoading, setFilterContextLoading] = useState(false);

  const [schedules, setSchedules] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [floors, setFloors] = useState([]);
  const [clients, setClients] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState(null);
  const [filterCleaningContext, setFilterCleaningContext] = useState(null);

  const [filters, setFilters] = useState({
    floorId: null,
    targetDate: dayjs(),
    roomId: null,
    clientId: null,
    employeeFio: "",
  });
  const [timesheetWeekStart, setTimesheetWeekStart] = useState(() => toMonday(dayjs()));

  const employeeOptions = useMemo(
    () =>
      employees.map((item) => ({
        value: item.id,
        label: `${fullName(item.person)} (${item.position})`,
      })),
    [employees]
  );

  const floorOptions = useMemo(
    () =>
      floors.map((item) => ({
        value: item.id,
        label: toFloorLabel(item),
      })),
    [floors]
  );

  const clientOptions = useMemo(
    () =>
      clients.map((item) => ({
        value: item.id,
        label: `${fullName(item.person)} (${item.city?.name ?? "город не указан"})`,
      })),
    [clients]
  );

  const roomOptions = useMemo(
    () =>
      [...rooms]
        .sort((a, b) => String(a.number).localeCompare(String(b.number), "ru"))
        .map((item) => ({
          value: item.id,
          label: `${toRoomLabel(item)} • ${toFloorLabel(item.floor)}`,
        })),
    [rooms]
  );

  const selectedSchedule = useMemo(
    () => schedules.find((item) => item.id === selectedScheduleId) ?? null,
    [schedules, selectedScheduleId]
  );

  const selectedRoom = useMemo(
    () => rooms.find((item) => item.id === filters.roomId) ?? null,
    [rooms, filters.roomId]
  );

  const targetDateIso = useMemo(
    () => (filters.targetDate ? filters.targetDate.format("YYYY-MM-DD") : null),
    [filters.targetDate]
  );

  const loadData = async () => {
    setLoading(true);
    try {
      const [schedulesData, employeesData, floorsData, clientsData, roomsData] = await Promise.all([
        getCleaningSchedules({ limit: 500, offset: 0 }),
        getEmployees({ limit: 500, offset: 0 }),
        getFloors({ limit: 500, offset: 0 }),
        getClients({ limit: 500, offset: 0 }),
        getRooms({ limit: 500, offset: 0 }),
      ]);
      setSchedules(schedulesData);
      setEmployees(employeesData);
      setFloors(floorsData);
      setClients(clientsData);
      setRooms(roomsData);
      setSelectedScheduleId((current) =>
        schedulesData.some((item) => item.id === current) ? current : schedulesData[0]?.id ?? null
      );
    } catch (error) {
      message.error(error?.response?.data?.detail ?? "Не удалось загрузить данные уборки");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedKey !== "cleaningSchedule") return;
    loadData();
  }, [selectedKey, refreshToken]);

  useEffect(() => {
    if (!selectedSchedule) return;
    // При выборе записи автоматически подставляем ее значения в форму редактирования.
    scheduleForm.setFieldsValue({
      employee_id: selectedSchedule.employee_id,
      floor_id: selectedSchedule.floor_id,
      start_date: selectedSchedule.start_date ? dayjs(selectedSchedule.start_date) : null,
      end_date: selectedSchedule.end_date ? dayjs(selectedSchedule.end_date) : null,
      schedule_type: selectedSchedule.schedule_type ?? SCHEDULE_TYPE_REGULAR,
      comment: selectedSchedule.comment ?? "",
    });
  }, [selectedSchedule, scheduleForm]);

  useEffect(() => {
    const loadClientCleaningContext = async () => {
      if ((!filters.clientId && !filters.roomId) || !targetDateIso) {
        setFilterCleaningContext(null);
        return;
      }
      setFilterContextLoading(true);
      try {
        const params = { target_date: targetDateIso };
        if (filters.clientId) params.client_id = filters.clientId;
        if (filters.roomId) params.room_id = filters.roomId;
        const data = await getClientRoomCleaners(params);
        setFilterCleaningContext(data);
      } catch {
        setFilterCleaningContext({ cleaners: [], schedule_ids: [] });
      } finally {
        setFilterContextLoading(false);
      }
    };

    if (selectedKey === "cleaningSchedule") {
      loadClientCleaningContext();
    }
  }, [selectedKey, filters.clientId, filters.roomId, targetDateIso]);

  const filteredSchedules = useMemo(() => {
    let rows = [...schedules];

    if (filters.floorId) {
      rows = rows.filter((item) => item.floor_id === filters.floorId);
    }

    if (targetDateIso) {
      rows = rows.filter((item) => isDateInRange(targetDateIso, item.start_date, item.end_date));
    }

    if (selectedRoom) {
      rows = rows.filter((item) => item.floor_id === selectedRoom.floor_id);
    }

    const fioFilter = filters.employeeFio.trim().toLowerCase();
    if (fioFilter) {
      rows = rows.filter((item) => fullName(item.employee?.person).toLowerCase().includes(fioFilter));
    }

    if (filters.clientId || filters.roomId) {
      if (!targetDateIso) {
        return [];
      }
      const scheduleIds = new Set(filterCleaningContext?.schedule_ids ?? []);
      rows = rows.filter((item) => scheduleIds.has(item.id));
    }

    return rows;
  }, [schedules, filters, selectedRoom, targetDateIso, filterCleaningContext]);

  const scheduleColumns = [
    { title: "ID", dataIndex: "id", key: "id", width: 70 },
    {
      title: "Сотрудник",
      key: "employee",
      render: (_, row) => renderPersonWithPhoto(row.employee?.person),
    },
    {
      title: "Этаж",
      key: "floor",
      width: 120,
      render: (_, row) => toFloorLabel(row.floor),
    },
    { title: "С", dataIndex: "start_date", key: "start_date", width: 120 },
    { title: "По", dataIndex: "end_date", key: "end_date", width: 120 },
    {
      title: "Тип",
      dataIndex: "schedule_type",
      key: "schedule_type",
      width: 190,
      render: (value) => <Tag color={statusColorByType(value)}>{value}</Tag>,
    },
    {
      title: "Комментарий",
      dataIndex: "comment",
      key: "comment",
      render: (value) => value || "—",
    },
  ];

  const cleanerColumns = [
    { title: "ID сотрудника", dataIndex: "employee_id", key: "employee_id", width: 130 },
    { title: "ФИО", dataIndex: "full_name", key: "full_name" },
    { title: "Должность", dataIndex: "position", key: "position", width: 180 },
    {
      title: "Тип графика",
      dataIndex: "schedule_type",
      key: "schedule_type",
      width: 190,
      render: (value) => <Tag color={statusColorByType(value)}>{value}</Tag>,
    },
  ];

  const weekStart = useMemo(() => timesheetWeekStart, [timesheetWeekStart]);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => weekStart.add(index, "day")),
    [weekStart]
  );

  const weekColumns = useMemo(() => {
    const dynamicColumns = weekDays.map((day, index) => {
      const key = day.format("YYYY-MM-DD");
      return {
        title: (
          <div>
            <div>{WEEKDAY_LABELS[index]}</div>
            <Text type="secondary">{day.format("DD.MM")}</Text>
          </div>
        ),
        dataIndex: key,
        key,
        width: 190,
        render: (entries) => (
          <div className={weekCellClassByEntries(entries)}>
            {entries?.length ? (
              entries.map((entry) => (
                <div key={`${entry.id}-${entry.employee_id}`} className="cleaning-week-entry">
                  {`${fullName(entry.employee?.person).toUpperCase()}, ${scheduleTypeLabel(entry.schedule_type)}`}
                </div>
              ))
            ) : (
              <Text type="secondary">—</Text>
            )}
          </div>
        ),
      };
    });

    return [
      {
        title: "Этаж",
        dataIndex: "floorLabel",
        key: "floorLabel",
        width: 140,
        fixed: "left",
      },
      ...dynamicColumns,
    ];
  }, [weekDays]);

  const weeklyRows = useMemo(() => {
    const floorRows = [...floors].sort((a, b) => Number(a.number) - Number(b.number));

    return floorRows.map((floor) => {
      const row = {
        key: floor.id,
        floorLabel: toFloorLabel(floor),
      };

      for (const day of weekDays) {
        const dayIso = day.format("YYYY-MM-DD");
        row[dayIso] = schedules.filter(
          (item) =>
            item.floor_id === floor.id && isDateInRange(dayIso, item.start_date, item.end_date)
        );
      }

      return row;
    });
  }, [floors, schedules, weekDays]);

  const handleCreateSchedule = async (values) => {
    setSubmitting(true);
    try {
      await createCleaningSchedule({
        employee_id: values.employee_id,
        floor_id: values.floor_id,
        start_date: values.start_date.format("YYYY-MM-DD"),
        end_date: values.end_date.format("YYYY-MM-DD"),
        schedule_type: values.schedule_type,
        comment: values.comment?.trim() || null,
      });
      message.success("График уборки создан");
      scheduleForm.resetFields();
      await loadData();
    } catch (error) {
      message.error(error?.response?.data?.detail ?? "Не удалось создать график уборки");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSelected = async () => {
    if (!selectedSchedule) {
      message.warning("Выберите запись графика");
      return;
    }
    let values;
    try {
      values = await scheduleForm.validateFields();
    } catch {
      return;
    }
    setSubmitting(true);
    try {
      await updateCleaningSchedule(selectedSchedule.id, {
        employee_id: values.employee_id,
        floor_id: values.floor_id,
        start_date: values.start_date.format("YYYY-MM-DD"),
        end_date: values.end_date.format("YYYY-MM-DD"),
        schedule_type: values.schedule_type,
        comment: values.comment?.trim() || null,
      });
      message.success("Запись графика обновлена");
      await loadData();
    } catch (error) {
      message.error(error?.response?.data?.detail ?? "Не удалось обновить запись графика");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!selectedSchedule) {
      message.warning("Выберите запись графика");
      return;
    }
    setSubmitting(true);
    try {
      await deleteCleaningSchedule(selectedSchedule.id);
      message.success("Запись графика удалена");
      await loadData();
    } catch (error) {
      message.error(error?.response?.data?.detail ?? "Не удалось удалить запись графика");
    } finally {
      setSubmitting(false);
    }
  };

  const resetFilters = () => {
    setFilters({
      floorId: null,
      targetDate: dayjs(),
      roomId: null,
      clientId: null,
      employeeFio: "",
    });
  };

  const handlePrevWeek = () => {
    setTimesheetWeekStart((prev) => prev.subtract(1, "week"));
  };

  const handleNextWeek = () => {
    setTimesheetWeekStart((prev) => prev.add(1, "week"));
  };

  const handleCurrentWeek = () => {
    setTimesheetWeekStart(toMonday(dayjs()));
  };

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card title="График уборки">
        <Form layout="vertical" form={scheduleForm} onFinish={handleCreateSchedule}>
          <Space wrap style={{ width: "100%" }} align="end">
            <Form.Item name="employee_id" label="Сотрудник" rules={[{ required: true }]}>
              <Select
                style={{ width: 320 }}
                showSearch
                options={employeeOptions}
                optionFilterProp="label"
                filterOption={selectFilterByLabel}
              />
            </Form.Item>
            <Form.Item name="floor_id" label="Этаж" rules={[{ required: true }]}>
              <Select style={{ width: 180 }} options={floorOptions} />
            </Form.Item>
            <Form.Item name="start_date" label="С" rules={[{ required: true }]}>
              <DatePicker format="DD.MM.YYYY" />
            </Form.Item>
            <Form.Item name="end_date" label="По" rules={[{ required: true }]}>
              <DatePicker format="DD.MM.YYYY" />
            </Form.Item>
            <Form.Item
              name="schedule_type"
              label="Тип"
              initialValue={SCHEDULE_TYPE_REGULAR}
              rules={[{ required: true }]}
            >
              <Select style={{ width: 220 }} options={SCHEDULE_TYPE_OPTIONS} />
            </Form.Item>
          </Space>
          <Form.Item name="comment" label="Комментарий">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Space>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Добавить график
            </Button>
            <Button onClick={handleEditSelected} loading={submitting}>
              Редактировать выбранный
            </Button>
            <Button danger onClick={handleDeleteSelected} loading={submitting}>
              Удалить выбранный
            </Button>
          </Space>
        </Form>
      </Card>

      <Card title="Фильтры графика">
        <div className="cleaning-filters-grid">
          <Select
            allowClear
            placeholder="Этаж"
            value={filters.floorId}
            options={floorOptions}
            onChange={(value) => setFilters((prev) => ({ ...prev, floorId: value ?? null }))}
          />
          <DatePicker
            format="DD.MM.YYYY"
            value={filters.targetDate}
            onChange={(value) => setFilters((prev) => ({ ...prev, targetDate: value ?? null }))}
          />
          <Select
            allowClear
            showSearch
            placeholder="Номер"
            value={filters.roomId}
            options={roomOptions}
            optionFilterProp="label"
            filterOption={selectFilterByLabel}
            onChange={(value) => setFilters((prev) => ({ ...prev, roomId: value ?? null }))}
          />
          <Select
            allowClear
            showSearch
            placeholder="Клиент"
            value={filters.clientId}
            options={clientOptions}
            optionFilterProp="label"
            filterOption={selectFilterByLabel}
            onChange={(value) => setFilters((prev) => ({ ...prev, clientId: value ?? null }))}
          />
          <Input
            placeholder="ФИО сотрудника"
            value={filters.employeeFio}
            onChange={(event) =>
              setFilters((prev) => ({ ...prev, employeeFio: event.target.value }))
            }
          />
          <Button onClick={resetFilters}>Сбросить фильтры</Button>
        </div>
        {(filters.clientId || filters.roomId) && !filters.targetDate ? (
          <Alert
            style={{ marginTop: 10 }}
            type="warning"
            showIcon
            message="Для фильтра по клиенту/номеру укажите дату."
          />
        ) : null}
      </Card>

      <Card>
        <Table
          rowKey="id"
          loading={loading || filterContextLoading}
          columns={scheduleColumns}
          dataSource={filteredSchedules}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          rowSelection={{
            type: "radio",
            selectedRowKeys: selectedScheduleId ? [selectedScheduleId] : [],
            onChange: (keys) => setSelectedScheduleId(keys[0] ?? null),
          }}
          onRow={(record) => ({
            onClick: () => setSelectedScheduleId(record.id),
          })}
          scroll={{ x: 1050 }}
          locale={{ emptyText: "Нет данных по выбранным фильтрам" }}
        />
      </Card>

      <Card
        title={`Неделя: ${weekDays[0].format("DD.MM.YYYY")} - ${weekDays[6].format("DD.MM.YYYY")}`}
        extra={
          <Space>
            <Button onClick={handlePrevWeek}>Назад</Button>
            <Button onClick={handleCurrentWeek}>Текущая</Button>
            <Button onClick={handleNextWeek}>Вперед</Button>
          </Space>
        }
      >
        <Table
          rowKey="key"
          columns={weekColumns}
          dataSource={weeklyRows}
          loading={loading}
          pagination={false}
          scroll={{ x: 1450 }}
          locale={{ emptyText: "Нет данных графика на выбранную неделю" }}
          size="small"
        />
      </Card>
    </Space>
  );
}
