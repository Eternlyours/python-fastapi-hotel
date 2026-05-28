import { useEffect, useMemo, useState } from "react";
import { Button, Card, Select, Space, Table, Tag, Typography, message } from "antd";
import { getInvoices, updateInvoice } from "../api/invoicesApi.js";

const { Title, Text } = Typography;

const STATUS_CREATED = "Создан";
const STATUS_PAID = "Оплачен";
const STATUS_CANCELLED = "Отменён";

function fullName(person) {
  if (!person) return "Не указан";
  return [person.last_name, person.first_name, person.middle_name]
    .filter(Boolean)
    .join(" ");
}

function formatRub(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function statusColor(status) {
  if (status === STATUS_PAID) return "green";
  if (status === STATUS_CANCELLED) return "red";
  if (status === STATUS_CREATED) return "orange";
  return "default";
}

export default function InvoicesPage({ selectedKey, refreshToken }) {
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    if (selectedKey !== "invoicesAll") return;

    let ignore = false;
    const load = async () => {
      setLoading(true);
      try {
        const data = await getInvoices({ limit: 500, offset: 0 });
        if (!ignore) setInvoices(data);
      } catch (error) {
        if (!ignore) {
          message.error(error?.response?.data?.detail ?? "Не удалось загрузить счета");
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    load();
    return () => {
      ignore = true;
    };
  }, [selectedKey, refreshToken]);

  const filteredInvoices = useMemo(() => {
    if (statusFilter === "all") return invoices;
    return invoices.filter((item) => item.status === statusFilter);
  }, [invoices, statusFilter]);

  const totals = useMemo(() => {
    return filteredInvoices.reduce(
      (acc, item) => {
        acc.count += 1;
        acc.total += Number(item.total_amount ?? 0);
        if (item.status === STATUS_CREATED) acc.unpaid += 1;
        return acc;
      },
      { count: 0, total: 0, unpaid: 0 }
    );
  }, [filteredInvoices]);

  const reload = async () => {
    const data = await getInvoices({ limit: 500, offset: 0 });
    setInvoices(data);
  };

  const handleUpdateStatus = async (invoiceId, status) => {
    setUpdatingId(invoiceId);
    try {
      await updateInvoice(invoiceId, { status });
      await reload();
      message.success("Статус счета обновлён");
    } catch (error) {
      message.error(error?.response?.data?.detail ?? "Не удалось обновить статус счета");
    } finally {
      setUpdatingId(null);
    }
  };

  const columns = [
    { title: "№", dataIndex: "invoice_number", key: "invoice_number", width: 150 },
    {
      title: "Дата",
      dataIndex: "issued_at",
      key: "issued_at",
      width: 170,
      render: (value) => (value ? String(value).replace("T", " ").slice(0, 16) : "—"),
    },
    {
      title: "Плательщик",
      key: "main_guest",
      render: (_, row) => fullName(row.main_guest?.person),
    },
    {
      title: "Комната",
      key: "room",
      width: 100,
      render: (_, row) => `№ ${row.stay?.room?.number ?? row.stay?.room_id ?? "—"}`,
    },
    { title: "Дней", dataIndex: "days_count", key: "days_count", width: 80 },
    {
      title: "Сумма",
      dataIndex: "total_amount",
      key: "total_amount",
      width: 150,
      render: (value) => formatRub(value),
    },
    {
      title: "Статус",
      dataIndex: "status",
      key: "status",
      width: 130,
      render: (value) => <Tag color={statusColor(value)}>{value}</Tag>,
    },
    {
      title: "Действия",
      key: "actions",
      width: 260,
      render: (_, row) => (
        <Space size={6}>
          <Button
            size="small"
            type="primary"
            ghost
            disabled={row.status === STATUS_PAID}
            loading={updatingId === row.id}
            onClick={() => handleUpdateStatus(row.id, STATUS_PAID)}
          >
            Оплачен
          </Button>
          <Button
            size="small"
            danger
            disabled={row.status === STATUS_CANCELLED}
            loading={updatingId === row.id}
            onClick={() => handleUpdateStatus(row.id, STATUS_CANCELLED)}
          >
            Отменить
          </Button>
          <Button
            size="small"
            disabled={row.status === STATUS_CREATED}
            loading={updatingId === row.id}
            onClick={() => handleUpdateStatus(row.id, STATUS_CREATED)}
          >
            Создан
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card>
        <Title level={3} style={{ marginBottom: 4 }}>
          Счета
        </Title>
        <Space size={24} wrap style={{ marginBottom: 10 }}>
          <Text>Записей: {totals.count}</Text>
          <Text>Неоплаченных: {totals.unpaid}</Text>
          <Text>Сумма: {formatRub(totals.total)}</Text>
        </Space>
        <Space wrap>
          <Text>Фильтр по статусу:</Text>
          <Select
            style={{ width: 220 }}
            value={statusFilter}
            options={[
              { value: "all", label: "Все статусы" },
              { value: STATUS_CREATED, label: STATUS_CREATED },
              { value: STATUS_PAID, label: STATUS_PAID },
              { value: STATUS_CANCELLED, label: STATUS_CANCELLED },
            ]}
            onChange={setStatusFilter}
          />
        </Space>
      </Card>

      <Card>
        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filteredInvoices}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          scroll={{ x: 1100 }}
        />
      </Card>
    </Space>
  );
}
