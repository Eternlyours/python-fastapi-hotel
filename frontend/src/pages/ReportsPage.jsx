import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Col,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import { getQuarterReport, getInvoices } from "../api/invoicesApi.js";
import { getStays } from "../api/staysApi.js";

const { Paragraph, Text, Title } = Typography;

function getCurrentQuarter() {
  const month = new Date().getMonth() + 1;
  return Math.floor((month - 1) / 3) + 1;
}

function dateToIso(value) {
  if (!value) return null;
  return String(value).slice(0, 10);
}

function addDaysToIso(isoDate, days) {
  const source = new Date(`${isoDate}T00:00:00`);
  source.setDate(source.getDate() + days);
  return source.toISOString().slice(0, 10);
}

function formatRub(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function formatInt(value) {
  return new Intl.NumberFormat("ru-RU").format(Number(value || 0));
}

function quarterMonthNumbers(quarter) {
  const startMonth = (quarter - 1) * 3;
  return [startMonth, startMonth + 1, startMonth + 2];
}

function quarterMonthItems(year, quarter) {
  const formatter = new Intl.DateTimeFormat("ru-RU", { month: "long" });
  return quarterMonthNumbers(quarter).map((monthIndex) => {
    const date = new Date(year, monthIndex, 1);
    const labelRaw = formatter.format(date);
    const label = `${labelRaw.charAt(0).toUpperCase()}${labelRaw.slice(1)}`;
    const month = String(monthIndex + 1).padStart(2, "0");
    return {
      key: `${year}-${month}`,
      label,
      amount: 0,
    };
  });
}

function parseNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function intersectsQuarter(stay, periodStart, periodEndExclusive) {
  const checkIn = dateToIso(stay?.check_in_date);
  const endRaw = dateToIso(stay?.actual_check_out_date) ?? dateToIso(stay?.planned_check_out_date);
  const checkOutExclusive = endRaw || periodEndExclusive;
  if (!checkIn) return false;
  return checkIn < periodEndExclusive && checkOutExclusive > periodStart;
}

async function fetchAllPaged(loader, pageSize = 500, pagesLimit = 20) {
  const result = [];
  for (let page = 0; page < pagesLimit; page += 1) {
    const offset = page * pageSize;
    const chunk = await loader({ limit: pageSize, offset });
    result.push(...chunk);
    if (chunk.length < pageSize) break;
  }
  return result;
}

export default function ReportsPage({ selectedKey, refreshToken }) {
  const isQuarterReport = selectedKey === "reportsQuarter";
  const currentYear = new Date().getFullYear();
  const [filters, setFilters] = useState({
    quarter: getCurrentQuarter(),
    year: currentYear,
  });
  const [appliedFilters, setAppliedFilters] = useState({
    quarter: getCurrentQuarter(),
    year: currentYear,
  });

  const [loading, setLoading] = useState(false);
  const [quarterReport, setQuarterReport] = useState(null);
  const [stays, setStays] = useState([]);
  const [invoices, setInvoices] = useState([]);

  const loadQuarterData = async (year, quarter) => {
    setLoading(true);
    try {
      const [quarterResult, staysResult, invoicesResult] = await Promise.allSettled([
        getQuarterReport(year, quarter),
        fetchAllPaged(getStays),
        fetchAllPaged(getInvoices),
      ]);

      if (quarterResult.status !== "fulfilled") {
        throw quarterResult.reason;
      }

      setQuarterReport(quarterResult.value);
      setStays(staysResult.status === "fulfilled" ? staysResult.value : []);
      setInvoices(invoicesResult.status === "fulfilled" ? invoicesResult.value : []);

      const failedBlocks = [];
      if (staysResult.status !== "fulfilled") {
        failedBlocks.push("статистика по клиентам в номерах");
      }
      if (invoicesResult.status !== "fulfilled") {
        failedBlocks.push("динамика дохода и доход по номерам");
      }
      if (failedBlocks.length > 0) {
        message.warning(`Часть данных не загрузилась: ${failedBlocks.join(", ")}`);
      }
    } catch (error) {
      message.error("Не удалось сформировать квартальный отчет");
      setQuarterReport(null);
      setStays([]);
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isQuarterReport) return;
    loadQuarterData(appliedFilters.year, appliedFilters.quarter);
  }, [isQuarterReport, appliedFilters, refreshToken]);

  const periodStart = quarterReport?.period_start ?? null;
  const periodEnd = quarterReport?.period_end ?? null;
  const periodEndExclusive = periodEnd ? addDaysToIso(periodEnd, 1) : null;

  const monthIncome = useMemo(() => {
    const months = quarterMonthItems(appliedFilters.year, appliedFilters.quarter);
    if (!periodStart || !periodEnd) return months;

    const byMonth = new Map(months.map((item) => [item.key, 0]));
    for (const invoice of invoices) {
      const issued = dateToIso(invoice?.issued_at);
      if (!issued || issued < periodStart || issued > periodEnd) continue;
      const monthKey = issued.slice(0, 7);
      if (!byMonth.has(monthKey)) continue;
      byMonth.set(monthKey, byMonth.get(monthKey) + parseNumber(invoice?.total_amount));
    }

    return months.map((item) => ({
      ...item,
      amount: byMonth.get(item.key) ?? 0,
    }));
  }, [appliedFilters, invoices, periodEnd, periodStart]);

  const roomDerivedStats = useMemo(() => {
    const roomClientSets = new Map();
    const roomIncome = new Map();

    for (const room of quarterReport?.rooms ?? []) {
      roomClientSets.set(room.room_id, new Set());
      roomIncome.set(room.room_id, 0);
    }

    if (periodStart && periodEndExclusive) {
      for (const stay of stays) {
        if (!intersectsQuarter(stay, periodStart, periodEndExclusive)) continue;
        const roomId = stay?.room_id;
        if (!roomClientSets.has(roomId)) continue;
        for (const guest of stay?.guests ?? []) {
          if (guest?.client_id) {
            roomClientSets.get(roomId).add(guest.client_id);
          }
        }
        if ((stay?.guests ?? []).length === 0 && stay?.main_guest?.id) {
          roomClientSets.get(roomId).add(stay.main_guest.id);
        }
      }

      for (const invoice of invoices) {
        const issued = dateToIso(invoice?.issued_at);
        if (!issued || issued < periodStart || issued > periodEnd) continue;
        const roomId = invoice?.stay?.room?.id;
        if (!roomIncome.has(roomId)) continue;
        roomIncome.set(roomId, roomIncome.get(roomId) + parseNumber(invoice?.total_amount));
      }
    }

    const rows = (quarterReport?.rooms ?? []).map((room) => {
      return {
        key: room.room_id,
        room_id: room.room_id,
        room_number: room.room_number,
        occupied_days: room.occupied_days,
        free_days: room.free_days,
        clients_count: roomClientSets.get(room.room_id)?.size ?? 0,
        income: roomIncome.get(room.room_id) ?? 0,
      };
    });

    rows.sort((a, b) => {
      if (b.occupied_days !== a.occupied_days) return b.occupied_days - a.occupied_days;
      if (b.income !== a.income) return b.income - a.income;
      return a.room_number.localeCompare(b.room_number, "ru");
    });

    return rows;
  }, [invoices, periodEnd, periodEndExclusive, periodStart, quarterReport, stays]);

  const summary = useMemo(() => {
    const totalOccupiedDays = (quarterReport?.rooms ?? []).reduce(
      (sum, room) => sum + parseNumber(room?.occupied_days),
      0
    );
    const totalFreeDays = (quarterReport?.rooms ?? []).reduce(
      (sum, room) => sum + parseNumber(room?.free_days),
      0
    );
    const totalRoomDays = totalOccupiedDays + totalFreeDays;
    const occupancyPercent = totalRoomDays > 0 ? (totalOccupiedDays / totalRoomDays) * 100 : 0;
    const totalIncome = parseNumber(quarterReport?.total_income);
    const topIncomeRoom = [...roomDerivedStats].sort((a, b) => b.income - a.income)[0] ?? null;

    return {
      totalOccupiedDays,
      totalFreeDays,
      totalRoomDays,
      occupancyPercent,
      totalIncome,
      topIncomeRoom,
    };
  }, [quarterReport, roomDerivedStats]);

  const yearOptions = useMemo(() => {
    const years = [];
    for (let year = currentYear - 3; year <= currentYear + 1; year += 1) {
      years.push({ label: String(year), value: year });
    }
    return years;
  }, [currentYear]);

  const quarterOptions = [
    { label: "1 квартал", value: 1 },
    { label: "2 квартал", value: 2 },
    { label: "3 квартал", value: 3 },
    { label: "4 квартал", value: 4 },
  ];

  const topColumns = [
    {
      title: "Номер",
      dataIndex: "room_number",
      key: "room_number",
      width: 90,
      render: (value) => <Tag color="blue">{value}</Tag>,
    },
    {
      title: "Занято дней",
      dataIndex: "occupied_days",
      key: "occupied_days",
      width: 120,
    },
    {
      title: "Свободно дней",
      dataIndex: "free_days",
      key: "free_days",
      width: 130,
    },
    {
      title: "Клиентов",
      dataIndex: "clients_count",
      key: "clients_count",
      width: 110,
    },
    {
      title: "Доход",
      dataIndex: "income",
      key: "income",
      width: 150,
      render: (value) => formatRub(value),
    },
  ];

  if (!isQuarterReport) {
    return (
      <Card>
        <Title level={4}>Раздел отчётов</Title>
        <Text type="secondary">Для этого подраздела страница будет добавлена следующим шагом.</Text>
      </Card>
    );
  }

  const monthIncomeRows = monthIncome.map((item) => ({
    key: item.key,
    month: item.label,
    amount: item.amount,
  }));

  const monthIncomeColumns = [
    {
      title: "Месяц",
      dataIndex: "month",
      key: "month",
      width: 170,
    },
    {
      title: "Доход",
      dataIndex: "amount",
      key: "amount",
      render: (value) => formatRub(value),
    },
  ];

  const occupancyRows = [
    {
      key: "occupied",
      metric: "Занятые дни",
      value: formatInt(summary.totalOccupiedDays),
    },
    {
      key: "free",
      metric: "Свободные дни",
      value: formatInt(summary.totalFreeDays),
    },
    {
      key: "all",
      metric: "Всего дней в квартале",
      value: formatInt(summary.totalRoomDays),
    },
    {
      key: "percent",
      metric: "Средняя загрузка",
      value: `${summary.occupancyPercent.toFixed(1)}%`,
    },
  ];

  const occupancyColumns = [
    {
      title: "Показатель",
      dataIndex: "metric",
      key: "metric",
      width: 220,
    },
    {
      title: "Значение",
      dataIndex: "value",
      key: "value",
    },
  ];

  return (
    <Space direction="vertical" size={16} className="reports-quarter-root">
      <Card>
        <Space direction="vertical" size={14} style={{ width: "100%" }}>
          <div>
            <Title level={3} style={{ marginBottom: 2 }}>
              Отчёт за квартал
            </Title>
          </div>

          <Row gutter={[12, 12]} align="middle">
            <Col xs={24} sm={12} md={8} lg={6}>
              <Text type="secondary">Квартал</Text>
              <Select
                value={filters.quarter}
                options={quarterOptions}
                style={{ width: "100%" }}
                onChange={(value) => setFilters((prev) => ({ ...prev, quarter: value }))}
              />
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Text type="secondary">Год</Text>
              <Select
                value={filters.year}
                options={yearOptions}
                style={{ width: "100%" }}
                onChange={(value) => setFilters((prev) => ({ ...prev, year: value }))}
              />
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Button
                type="primary"
                style={{ width: "100%", marginTop: 22 }}
                loading={loading}
                onClick={() => setAppliedFilters(filters)}
              >
                Сформировать
              </Button>
            </Col>
            <Col xs={24} sm={12} md={24} lg={6}>
              <Card size="small" className="reports-period-card">
                <Text type="secondary">Период отчёта</Text>
                <div className="reports-period-value">
                  {periodStart && periodEnd ? `${periodStart} - ${periodEnd}` : "-"}
                </div>
              </Card>
            </Col>
          </Row>
        </Space>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic
              title="Клиентов за период"
              value={formatInt(quarterReport?.clients_count ?? 0)}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic
              title="Общая сумма дохода"
              value={formatRub(summary.totalIncome)}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic
              title="Средняя загрузка"
              value={`${summary.occupancyPercent.toFixed(1)}%`}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic
              title="Свободных дней"
              value={formatInt(summary.totalFreeDays)}
              suffix={summary.totalRoomDays > 0 ? `из ${formatInt(summary.totalRoomDays)}` : ""}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <Card title="Динамика дохода по месяцам" loading={loading}>
            <Table
              columns={monthIncomeColumns}
              dataSource={monthIncomeRows}
              pagination={false}
              size="small"
            />
          </Card>
        </Col>
        <Col xs={24} lg={9}>
          <Card title="Соотношение занятых и свободных номеров" loading={loading}>
            <Table
              columns={occupancyColumns}
              dataSource={occupancyRows}
              pagination={false}
              size="small"
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={17}>
          <Card title="ТОП номеров за квартал" loading={loading}>
            <Table
              columns={topColumns}
              dataSource={roomDerivedStats}
              pagination={{ pageSize: 8, hideOnSinglePage: true }}
              size="small"
              scroll={{ x: 820 }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={7}>
          <Card title="Итоги по кварталу" loading={loading}>
            <Space direction="vertical" size={10} style={{ width: "100%" }}>
              <div className="reports-total-row">
                <Text>Всего клиентов</Text>
                <Text strong>{formatInt(quarterReport?.clients_count ?? 0)}</Text>
              </div>
              <div className="reports-total-row">
                <Text>Всего занятых дней</Text>
                <Text strong>{formatInt(summary.totalOccupiedDays)}</Text>
              </div>
              <div className="reports-total-row">
                <Text>Всего свободных дней</Text>
                <Text strong>{formatInt(summary.totalFreeDays)}</Text>
              </div>
              <div className="reports-total-row">
                <Text>Средняя загрузка</Text>
                <Text strong>{summary.occupancyPercent.toFixed(1)}%</Text>
              </div>
              <div className="reports-total-row">
                <Text>Общий доход</Text>
                <Text strong>{formatRub(summary.totalIncome)}</Text>
              </div>
              <div className="reports-total-row">
                <Text>Номер с наибольшим доходом</Text>
                <Text strong>
                  {summary.topIncomeRoom
                    ? `${summary.topIncomeRoom.room_number} (${formatRub(summary.topIncomeRoom.income)})`
                    : "-"}
                </Text>
              </div>
            </Space>
          </Card>
        </Col>
      </Row>
    </Space>
  );
}
