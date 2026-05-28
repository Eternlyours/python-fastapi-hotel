import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  DatePicker,
  Form,
  Image,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import dayjs from "dayjs";
import { getCities } from "../api/citiesApi.js";
import { createClient, deleteClient, getClients, updateClient } from "../api/clientsApi.js";
import {
  createEmployee,
  deleteEmployee,
  getEmployees,
  updateEmployee,
} from "../api/employeesApi.js";
import { createPerson, getPersons, updatePerson, uploadPersonPhoto } from "../api/personsApi.js";
import { createUser } from "../api/usersApi.js";
import { getPersonPhotoUrl } from "../utils/helperPhoto.js";

const { Text } = Typography;

const USER_ROLE_OPTIONS = [
  { value: "admin", label: "Администратор" },
  { value: "manager", label: "Менеджер" },
  { value: "employee", label: "Сотрудник" },
];

const EMPLOYEE_POSITION_OPTIONS = [
  { value: "Администратор", label: "Администратор" },
  { value: "Менеджер", label: "Менеджер" },
  { value: "Уборщик", label: "Уборщик" },
];

function fullName(person) {
  if (!person) return "Не указано";
  return [person.last_name, person.first_name, person.middle_name].filter(Boolean).join(" ");
}

function toDateString(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  return value.format("YYYY-MM-DD");
}

function buildPersonPayload(values) {
  return {
    last_name: values.last_name?.trim(),
    first_name: values.first_name?.trim(),
    middle_name: values.middle_name?.trim() || null,
    passport_number: values.passport_number?.trim(),
    phone: values.phone?.trim(),
  };
}

function normalizeError(error, fallback) {
  return error?.response?.data?.detail ?? fallback;
}

function renderPersonWithPhoto(person) {
  const fullNameValue = fullName(person);
  return (
    <div className="person-with-photo">
      <Image
        width={70}
        height={70}
        src={getPersonPhotoUrl(person)}
        className="person-photo-rect"
        preview={{}}
        alt={fullNameValue}
      />
      <span className="person-with-photo-name">{fullNameValue}</span>
    </div>
  );
}

export default function PeopleAccessPage({ selectedKey, refreshToken }) {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [persons, setPersons] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [cities, setCities] = useState([]);
  const [createdUser, setCreatedUser] = useState(null);

  const [isPersonModalOpen, setIsPersonModalOpen] = useState(false);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);

  const [editingPerson, setEditingPerson] = useState(null);
  const [editingClient, setEditingClient] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);

  const [personPhotoList, setPersonPhotoList] = useState([]);
  const [clientPhotoList, setClientPhotoList] = useState([]);
  const [employeePhotoList, setEmployeePhotoList] = useState([]);

  const [personForm] = Form.useForm();
  const [clientForm] = Form.useForm();
  const [employeeForm] = Form.useForm();
  const [userForm] = Form.useForm();
  const [filters, setFilters] = useState({
    persons: {
      fio: "",
      passport: "",
      phone: "",
      sortFio: "asc",
    },
    clients: {
      fio: "",
      city: "",
      passport: "",
      stayStatus: "all",
      sortFio: "asc",
    },
    employees: {
      fio: "",
      position: "all",
      isActive: "all",
      hiredAt: null,
      sortFio: "asc",
    },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [personsData, clientsData, employeesData, citiesData] = await Promise.all([
        getPersons({ kind: "all", limit: 500, offset: 0 }),
        getClients({ limit: 500, offset: 0 }),
        getEmployees({ limit: 500, offset: 0 }),
        getCities({ limit: 500, offset: 0 }),
      ]);
      setPersons(personsData);
      setClients(clientsData);
      setEmployees(employeesData);
      setCities(citiesData);
    } catch {
      message.error("Не удалось загрузить данные");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (["persons", "clients", "employees", "users", "profile"].includes(selectedKey)) {
      loadData();
    }
  }, [selectedKey, refreshToken]);

  const employeePersons = useMemo(() => persons.filter((person) => person.employee), [persons]);
  const usersFromPersons = useMemo(() => persons.filter((person) => person.user), [persons]);

  const cityOptions = useMemo(
    () => cities.map((city) => ({ value: city.id, label: city.name })),
    [cities]
  );

  const filteredPersons = useMemo(() => {
    const fioFilter = filters.persons.fio.trim().toLowerCase();
    const passportFilter = filters.persons.passport.trim().toLowerCase();
    const phoneFilter = filters.persons.phone.trim().toLowerCase();
    const sorted = [...persons].sort((a, b) => {
      const cmp = fullName(a).localeCompare(fullName(b), "ru", { sensitivity: "base" });
      return filters.persons.sortFio === "asc" ? cmp : -cmp;
    });
    return sorted.filter((row) => {
      if (fioFilter && !fullName(row).toLowerCase().includes(fioFilter)) return false;
      if (passportFilter && !String(row.passport_number ?? "").toLowerCase().includes(passportFilter)) return false;
      if (phoneFilter && !String(row.phone ?? "").toLowerCase().includes(phoneFilter)) return false;
      return true;
    });
  }, [persons, filters.persons]);

  const filteredClients = useMemo(() => {
    const fioFilter = filters.clients.fio.trim().toLowerCase();
    const cityFilter = filters.clients.city.trim().toLowerCase();
    const passportFilter = filters.clients.passport.trim().toLowerCase();
    const sorted = [...clients].sort((a, b) => {
      const cmp = fullName(a.person).localeCompare(fullName(b.person), "ru", {
        sensitivity: "base",
      });
      return filters.clients.sortFio === "asc" ? cmp : -cmp;
    });
    return sorted.filter((row) => {
      if (fioFilter && !fullName(row.person).toLowerCase().includes(fioFilter)) return false;
      if (cityFilter && !String(row.city?.name ?? "").toLowerCase().includes(cityFilter)) return false;
      if (passportFilter && !String(row.person?.passport_number ?? "").toLowerCase().includes(passportFilter)) return false;
      if (filters.clients.stayStatus !== "all" && (row.stay_status ?? "") !== filters.clients.stayStatus) return false;
      return true;
    });
  }, [clients, filters.clients]);

  const filteredEmployees = useMemo(() => {
    const fioFilter = filters.employees.fio.trim().toLowerCase();
    const sorted = [...employees].sort((a, b) => {
      const cmp = fullName(a.person).localeCompare(fullName(b.person), "ru", {
        sensitivity: "base",
      });
      return filters.employees.sortFio === "asc" ? cmp : -cmp;
    });
    return sorted.filter((row) => {
      if (fioFilter && !fullName(row.person).toLowerCase().includes(fioFilter)) return false;
      if (filters.employees.position !== "all" && row.position !== filters.employees.position) return false;
      if (filters.employees.isActive !== "all" && String(row.is_active) !== filters.employees.isActive) return false;
      if (filters.employees.hiredAt) {
        if (!row.hired_at) return false;
        if (!dayjs(row.hired_at).isSame(filters.employees.hiredAt, "day")) return false;
      }
      return true;
    });
  }, [employees, filters.employees]);

  const clientStayStatuses = useMemo(() => {
    const values = Array.from(new Set(clients.map((item) => item.stay_status).filter(Boolean)));
    return [{ value: "all", label: "Все статусы" }, ...values.map((value) => ({ value, label: value }))];
  }, [clients]);

  const openCreatePersonModal = () => {
    setEditingPerson(null);
    setPersonPhotoList([]);
    personForm.resetFields();
    setIsPersonModalOpen(true);
  };

  const openEditPersonModal = (person) => {
    setEditingPerson(person);
    setPersonPhotoList([]);
    personForm.setFieldsValue({
      last_name: person.last_name,
      first_name: person.first_name,
      middle_name: person.middle_name,
      passport_number: person.passport_number,
      phone: person.phone,
      photo_description: "",
    });
    setIsPersonModalOpen(true);
  };

  const handleSavePerson = async (values) => {
    setSubmitting(true);
    try {
      if (editingPerson) {
        await updatePerson(editingPerson.id, buildPersonPayload(values));
        const photoFile = personPhotoList?.[0]?.originFileObj;
        if (photoFile) {
          await uploadPersonPhoto(editingPerson.id, photoFile, {
            is_main: true,
            description: values.photo_description?.trim() || null,
          });
        }
        message.success("Физическое лицо обновлено");
      } else {
        const person = await createPerson(buildPersonPayload(values));
        const photoFile = personPhotoList?.[0]?.originFileObj;
        if (photoFile) {
          await uploadPersonPhoto(person.id, photoFile, {
            is_main: true,
            description: values.photo_description?.trim() || null,
          });
        }
        message.success("Физическое лицо создано");
      }
      setIsPersonModalOpen(false);
      setEditingPerson(null);
      setPersonPhotoList([]);
      personForm.resetFields();
      await loadData();
    } catch (error) {
      message.error(normalizeError(error, "Не удалось сохранить физическое лицо"));
    } finally {
      setSubmitting(false);
    }
  };

  const openCreateClientModal = () => {
    setEditingClient(null);
    setClientPhotoList([]);
    clientForm.resetFields();
    setIsClientModalOpen(true);
  };

  const openEditClientModal = (client) => {
    setEditingClient(client);
    setClientPhotoList([]);
    clientForm.setFieldsValue({
      last_name: client.person?.last_name,
      first_name: client.person?.first_name,
      middle_name: client.person?.middle_name,
      passport_number: client.person?.passport_number,
      phone: client.person?.phone,
      city_id: client.city_id,
      photo_description: "",
    });
    setIsClientModalOpen(true);
  };

  const handleSaveClient = async (values) => {
    setSubmitting(true);
    try {
      if (editingClient) {
        await updatePerson(editingClient.person.id, buildPersonPayload(values));
        await updateClient(editingClient.id, { city_id: values.city_id });
        const photoFile = clientPhotoList?.[0]?.originFileObj;
        if (photoFile) {
          await uploadPersonPhoto(editingClient.person.id, photoFile, {
            is_main: true,
            description: values.photo_description?.trim() || null,
          });
        }
        message.success("Клиент обновлен");
      } else {
        const person = await createPerson(buildPersonPayload(values));
        const photoFile = clientPhotoList?.[0]?.originFileObj;
        if (photoFile) {
          await uploadPersonPhoto(person.id, photoFile, {
            is_main: true,
            description: values.photo_description?.trim() || null,
          });
        }
        await createClient({ person_id: person.id, city_id: values.city_id });
        message.success("Клиент создан");
      }
      setIsClientModalOpen(false);
      setEditingClient(null);
      setClientPhotoList([]);
      clientForm.resetFields();
      await loadData();
    } catch (error) {
      message.error(normalizeError(error, "Не удалось сохранить клиента"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClient = async (clientId) => {
    try {
      await deleteClient(clientId);
      message.success("Клиент удален");
      await loadData();
    } catch (error) {
      message.error(normalizeError(error, "Не удалось удалить клиента"));
    }
  };

  const openCreateEmployeeModal = () => {
    setEditingEmployee(null);
    setEmployeePhotoList([]);
    employeeForm.setFieldsValue({
      position: "Уборщик",
      is_active: true,
      hired_at: dayjs(),
      photo_description: "",
    });
    setIsEmployeeModalOpen(true);
  };

  const openEditEmployeeModal = (employee) => {
    setEditingEmployee(employee);
    setEmployeePhotoList([]);
    employeeForm.setFieldsValue({
      last_name: employee.person?.last_name,
      first_name: employee.person?.first_name,
      middle_name: employee.person?.middle_name,
      passport_number: employee.person?.passport_number,
      phone: employee.person?.phone,
      position: employee.position,
      is_active: employee.is_active,
      hired_at: employee.hired_at ? dayjs(employee.hired_at) : null,
      fired_at: employee.fired_at ? dayjs(employee.fired_at) : null,
      photo_description: "",
    });
    setIsEmployeeModalOpen(true);
  };

  const handleSaveEmployee = async (values) => {
    setSubmitting(true);
    try {
      const payloadEmployee = {
        position: values.position,
        is_active: values.is_active,
        hired_at: toDateString(values.hired_at),
        fired_at: toDateString(values.fired_at),
      };

      if (editingEmployee) {
        await updatePerson(editingEmployee.person.id, buildPersonPayload(values));
        await updateEmployee(editingEmployee.id, payloadEmployee);
        const photoFile = employeePhotoList?.[0]?.originFileObj;
        if (photoFile) {
          await uploadPersonPhoto(editingEmployee.person.id, photoFile, {
            is_main: true,
            description: values.photo_description?.trim() || null,
          });
        }
        message.success("Сотрудник обновлен");
      } else {
        const person = await createPerson(buildPersonPayload(values));
        const photoFile = employeePhotoList?.[0]?.originFileObj;
        if (photoFile) {
          await uploadPersonPhoto(person.id, photoFile, {
            is_main: true,
            description: values.photo_description?.trim() || null,
          });
        }
        await createEmployee({ ...payloadEmployee, person_id: person.id });
        message.success("Сотрудник создан");
      }
      setIsEmployeeModalOpen(false);
      setEditingEmployee(null);
      setEmployeePhotoList([]);
      employeeForm.resetFields();
      await loadData();
    } catch (error) {
      message.error(normalizeError(error, "Не удалось сохранить сотрудника"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEmployee = async (employeeId) => {
    try {
      await deleteEmployee(employeeId);
      message.success("Сотрудник удален");
      await loadData();
    } catch (error) {
      message.error(normalizeError(error, "Не удалось удалить сотрудника"));
    }
  };

  const openCreateUserModal = () => {
    userForm.setFieldsValue({
      role: "employee",
      person_id: null,
    });
    setIsUserModalOpen(true);
  };

  const handleCreateUser = async (values) => {
    setSubmitting(true);
    try {
      const payload = {
        username: values.username.trim(),
        password: values.password,
        role: values.role,
        person_id: values.person_id || null,
      };
      const user = await createUser(payload);
      setCreatedUser(user);
      message.success("Пользователь создан");
      setIsUserModalOpen(false);
      userForm.resetFields();
      await loadData();
    } catch (error) {
      message.error(normalizeError(error, "Не удалось создать пользователя"));
    } finally {
      setSubmitting(false);
    }
  };

  const personColumns = [
    { title: "ID", dataIndex: "id", width: 70 },
    {
      title: "ФИО",
      key: "full_name",
      render: (_, row) => renderPersonWithPhoto(row),
    },
    { title: "Паспорт", dataIndex: "passport_number", width: 170 },
    { title: "Телефон", dataIndex: "phone", width: 170 },
    {
      title: "Роли",
      key: "roles",
      render: (_, row) => (
        <Space size={[4, 4]} wrap>
          {row.client ? <Tag color="blue">Клиент</Tag> : null}
          {row.employee ? <Tag color="green">Сотрудник</Tag> : null}
          {row.user ? <Tag color="purple">Пользователь</Tag> : null}
          {!row.client && !row.employee && !row.user ? <Tag>Только Person</Tag> : null}
        </Space>
      ),
    },
    {
      title: "Действия",
      key: "actions",
      width: 140,
      render: (_, row) => (
        <Button type="link" onClick={() => openEditPersonModal(row)}>
          Редактировать
        </Button>
      ),
    },
  ];

  const clientColumns = [
    { title: "ID", dataIndex: "id", width: 70 },
    {
      title: "ФИО",
      key: "full_name",
      render: (_, row) => renderPersonWithPhoto(row.person),
    },
    { title: "Город", dataIndex: ["city", "name"], width: 180 },
    { title: "Паспорт", dataIndex: ["person", "passport_number"], width: 170 },
    { title: "Телефон", dataIndex: ["person", "phone"], width: 170 },
    {
      title: "Статус заселения",
      dataIndex: "stay_status",
      width: 170,
      render: (value) => value || "Нет активного",
    },
    {
      title: "Действия",
      key: "actions",
      width: 220,
      render: (_, row) => (
        <Space size={4}>
          <Button type="link" onClick={() => openEditClientModal(row)}>
            Редактировать
          </Button>
          <Popconfirm
            title="Удалить клиента?"
            okText="Удалить"
            cancelText="Отмена"
            onConfirm={() => handleDeleteClient(row.id)}
          >
            <Button type="link" danger>
              Удалить
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const employeeColumns = [
    { title: "ID", dataIndex: "id", width: 70 },
    {
      title: "ФИО",
      key: "full_name",
      render: (_, row) => renderPersonWithPhoto(row.person),
    },
    { title: "Должность", dataIndex: "position", width: 170 },
    {
      title: "Статус",
      dataIndex: "is_active",
      width: 120,
      render: (value) => (value ? <Tag color="green">Активен</Tag> : <Tag>Не активен</Tag>),
    },
    { title: "Дата приема", dataIndex: "hired_at", width: 140 },
    { title: "Дата увольнения", dataIndex: "fired_at", width: 150, render: (v) => v || "-" },
    {
      title: "Действия",
      key: "actions",
      width: 220,
      render: (_, row) => (
        <Space size={4}>
          <Button type="link" onClick={() => openEditEmployeeModal(row)}>
            Редактировать
          </Button>
          <Popconfirm
            title="Удалить сотрудника?"
            okText="Удалить"
            cancelText="Отмена"
            onConfirm={() => handleDeleteEmployee(row.id)}
          >
            <Button type="link" danger>
              Удалить
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const usersColumns = [
    { title: "ID", dataIndex: ["user", "id"], width: 70 },
    { title: "Логин", dataIndex: ["user", "username"], width: 180 },
    { title: "Роль", dataIndex: ["user", "role"], width: 180 },
    {
      title: "Сотрудник",
      key: "person",
      render: (_, row) => fullName(row),
    },
    {
      title: "Активность",
      dataIndex: ["user", "is_active"],
      width: 130,
      render: (value) => (value ? <Tag color="green">Активен</Tag> : <Tag>Не активен</Tag>),
    },
  ];

  const sectionConfig = {
    persons: {
      title: "Физические лица",
      buttonText: "Создать Person",
      onCreate: openCreatePersonModal,
      columns: personColumns,
      data: filteredPersons,
    },
    clients: {
      title: "Клиенты",
      buttonText: "Создать клиента",
      onCreate: openCreateClientModal,
      columns: clientColumns,
      data: filteredClients,
    },
    employees: {
      title: "Сотрудники",
      buttonText: "Создать сотрудника",
      onCreate: openCreateEmployeeModal,
      columns: employeeColumns,
      data: filteredEmployees,
    },
    users: {
      title: "Пользователи",
      buttonText: "Создать пользователя",
      onCreate: openCreateUserModal,
      columns: usersColumns,
      data: usersFromPersons,
    },
  };

  const section = sectionConfig[selectedKey] ?? sectionConfig.persons;

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card>
        <Space direction="vertical" size={8} style={{ width: "100%" }}>
          <Space style={{ width: "100%", justifyContent: "space-between" }} wrap>
            <Text strong>{section.title}</Text>
            <Button type="primary" onClick={section.onCreate}>
              {section.buttonText}
            </Button>
          </Space>

          {selectedKey === "persons" ? (
            <Space wrap>
              <Input
                style={{ width: 240 }}
                placeholder="Поиск по ФИО"
                value={filters.persons.fio}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    persons: { ...prev.persons, fio: event.target.value },
                  }))
                }
              />
              <Input
                style={{ width: 180 }}
                placeholder="Паспорт"
                value={filters.persons.passport}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    persons: { ...prev.persons, passport: event.target.value },
                  }))
                }
              />
              <Input
                style={{ width: 180 }}
                placeholder="Телефон"
                value={filters.persons.phone}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    persons: { ...prev.persons, phone: event.target.value },
                  }))
                }
              />
              <Select
                style={{ width: 200 }}
                value={filters.persons.sortFio}
                options={[
                  { value: "asc", label: "ФИО: А-Я" },
                  { value: "desc", label: "ФИО: Я-А" },
                ]}
                onChange={(value) =>
                  setFilters((prev) => ({
                    ...prev,
                    persons: { ...prev.persons, sortFio: value },
                  }))
                }
              />
            </Space>
          ) : null}

          {selectedKey === "clients" ? (
            <Space wrap>
              <Input
                style={{ width: 220 }}
                placeholder="Поиск по ФИО"
                value={filters.clients.fio}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    clients: { ...prev.clients, fio: event.target.value },
                  }))
                }
              />
              <Input
                style={{ width: 180 }}
                placeholder="Город"
                value={filters.clients.city}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    clients: { ...prev.clients, city: event.target.value },
                  }))
                }
              />
              <Input
                style={{ width: 180 }}
                placeholder="Паспорт"
                value={filters.clients.passport}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    clients: { ...prev.clients, passport: event.target.value },
                  }))
                }
              />
              <Select
                style={{ width: 220 }}
                value={filters.clients.stayStatus}
                options={clientStayStatuses}
                onChange={(value) =>
                  setFilters((prev) => ({
                    ...prev,
                    clients: { ...prev.clients, stayStatus: value },
                  }))
                }
              />
              <Select
                style={{ width: 200 }}
                value={filters.clients.sortFio}
                options={[
                  { value: "asc", label: "ФИО: А-Я" },
                  { value: "desc", label: "ФИО: Я-А" },
                ]}
                onChange={(value) =>
                  setFilters((prev) => ({
                    ...prev,
                    clients: { ...prev.clients, sortFio: value },
                  }))
                }
              />
            </Space>
          ) : null}

          {selectedKey === "employees" ? (
            <Space wrap>
              <Input
                style={{ width: 220 }}
                placeholder="Поиск по ФИО"
                value={filters.employees.fio}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    employees: { ...prev.employees, fio: event.target.value },
                  }))
                }
              />
              <Select
                style={{ width: 180 }}
                value={filters.employees.position}
                options={[
                  { value: "all", label: "Все должности" },
                  ...EMPLOYEE_POSITION_OPTIONS,
                ]}
                onChange={(value) =>
                  setFilters((prev) => ({
                    ...prev,
                    employees: { ...prev.employees, position: value },
                  }))
                }
              />
              <Select
                style={{ width: 170 }}
                value={filters.employees.isActive}
                options={[
                  { value: "all", label: "Любой статус" },
                  { value: "true", label: "Активен" },
                  { value: "false", label: "Не активен" },
                ]}
                onChange={(value) =>
                  setFilters((prev) => ({
                    ...prev,
                    employees: { ...prev.employees, isActive: value },
                  }))
                }
              />
              <DatePicker
                style={{ width: 180 }}
                format="DD.MM.YYYY"
                placeholder="Дата приема"
                value={filters.employees.hiredAt}
                onChange={(value) =>
                  setFilters((prev) => ({
                    ...prev,
                    employees: { ...prev.employees, hiredAt: value },
                  }))
                }
              />
              <Select
                style={{ width: 200 }}
                value={filters.employees.sortFio}
                options={[
                  { value: "asc", label: "ФИО: А-Я" },
                  { value: "desc", label: "ФИО: Я-А" },
                ]}
                onChange={(value) =>
                  setFilters((prev) => ({
                    ...prev,
                    employees: { ...prev.employees, sortFio: value },
                  }))
                }
              />
            </Space>
          ) : null}

          <Table
            rowKey="id"
            loading={loading}
            columns={section.columns}
            dataSource={section.data}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: 900 }}
          />
        </Space>
      </Card>

      {createdUser ? (
        <Card>
          <Text>
            Последний созданный пользователь: <b>{createdUser.username}</b>, роль: <b>{createdUser.role}</b>
          </Text>
        </Card>
      ) : null}

      <Modal
        open={isPersonModalOpen}
        title={editingPerson ? "Редактировать физическое лицо" : "Создать физическое лицо"}
        onCancel={() => {
          setIsPersonModalOpen(false);
          setEditingPerson(null);
          setPersonPhotoList([]);
          personForm.resetFields();
        }}
        footer={null}
        destroyOnClose
      >
        <Form form={personForm} layout="vertical" onFinish={handleSavePerson}>
          <Form.Item name="last_name" label="Фамилия" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="first_name" label="Имя" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="middle_name" label="Отчество">
            <Input />
          </Form.Item>
          <Form.Item name="passport_number" label="Паспорт" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="Телефон" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="photo" label="Фотография">
            <Upload
              beforeUpload={() => false}
              fileList={personPhotoList}
              onChange={({ fileList }) => setPersonPhotoList(fileList)}
              maxCount={1}
              accept="image/*"
            >
              <Button>Выбрать фото</Button>
            </Upload>
          </Form.Item>
          <Form.Item name="photo_description" label="Описание фото">
            <Input placeholder="Например: основное фото" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting}>
            Сохранить
          </Button>
        </Form>
      </Modal>

      <Modal
        open={isClientModalOpen}
        title={editingClient ? "Редактировать клиента" : "Создать клиента"}
        onCancel={() => {
          setIsClientModalOpen(false);
          setEditingClient(null);
          setClientPhotoList([]);
          clientForm.resetFields();
        }}
        footer={null}
        destroyOnClose
      >
        <Form form={clientForm} layout="vertical" onFinish={handleSaveClient}>
          <Form.Item name="last_name" label="Фамилия" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="first_name" label="Имя" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="middle_name" label="Отчество">
            <Input />
          </Form.Item>
          <Form.Item name="passport_number" label="Паспорт" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="Телефон" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="city_id" label="Город" rules={[{ required: true }]}>
            <Select showSearch options={cityOptions} />
          </Form.Item>
          <Form.Item name="photo" label="Фотография">
            <Upload
              beforeUpload={() => false}
              fileList={clientPhotoList}
              onChange={({ fileList }) => setClientPhotoList(fileList)}
              maxCount={1}
              accept="image/*"
            >
              <Button>Выбрать фото</Button>
            </Upload>
          </Form.Item>
          <Form.Item name="photo_description" label="Описание фото">
            <Input placeholder="Например: фото клиента" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting}>
            Сохранить
          </Button>
        </Form>
      </Modal>

      <Modal
        open={isEmployeeModalOpen}
        title={editingEmployee ? "Редактировать сотрудника" : "Создать сотрудника"}
        onCancel={() => {
          setIsEmployeeModalOpen(false);
          setEditingEmployee(null);
          setEmployeePhotoList([]);
          employeeForm.resetFields();
        }}
        footer={null}
        destroyOnClose
      >
        <Form form={employeeForm} layout="vertical" onFinish={handleSaveEmployee}>
          <Form.Item name="last_name" label="Фамилия" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="first_name" label="Имя" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="middle_name" label="Отчество">
            <Input />
          </Form.Item>
          <Form.Item name="passport_number" label="Паспорт" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="Телефон" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="position" label="Должность" rules={[{ required: true }]}>
            <Select options={EMPLOYEE_POSITION_OPTIONS} />
          </Form.Item>
          <Form.Item name="hired_at" label="Дата приема" rules={[{ required: true }]}>
            <DatePicker format="DD.MM.YYYY" style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="fired_at" label="Дата увольнения">
            <DatePicker format="DD.MM.YYYY" style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="is_active" label="Статус" rules={[{ required: true }]}>
            <Select
              options={[
                { value: true, label: "Активен" },
                { value: false, label: "Не активен" },
              ]}
            />
          </Form.Item>
          <Form.Item name="photo" label="Фотография">
            <Upload
              beforeUpload={() => false}
              fileList={employeePhotoList}
              onChange={({ fileList }) => setEmployeePhotoList(fileList)}
              maxCount={1}
              accept="image/*"
            >
              <Button>Выбрать фото</Button>
            </Upload>
          </Form.Item>
          <Form.Item name="photo_description" label="Описание фото">
            <Input placeholder="Например: фото сотрудника" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting}>
            Сохранить
          </Button>
        </Form>
      </Modal>

      <Modal
        open={isUserModalOpen}
        title="Создать пользователя"
        onCancel={() => {
          setIsUserModalOpen(false);
          userForm.resetFields();
        }}
        footer={null}
        destroyOnClose
      >
        <Form form={userForm} layout="vertical" onFinish={handleCreateUser}>
          <Form.Item name="username" label="Логин" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="password" label="Пароль" rules={[{ required: true }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="role" label="Роль" rules={[{ required: true }]}>
            <Select options={USER_ROLE_OPTIONS} />
          </Form.Item>
          <Form.Item name="person_id" label="Связать с сотрудником (опционально)">
            <Select
              allowClear
              options={employeePersons.map((person) => ({
                value: person.id,
                label: `${fullName(person)} (${person.passport_number})`,
              }))}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting}>
            Создать
          </Button>
        </Form>
      </Modal>
    </Space>
  );
}
