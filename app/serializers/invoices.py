from models import Invoice
from schemas.hotel_read import InvoiceDetailedRead
from serializers.stays import serialize_stay


def serialize_invoice(invoice: Invoice) -> InvoiceDetailedRead:
    stay_data = serialize_stay(invoice.stay)
    residents = [guest.client for guest in stay_data.guests]
    return InvoiceDetailedRead(
        id=invoice.id,
        stay_id=invoice.stay_id,
        invoice_number=invoice.invoice_number,
        days_count=invoice.days_count,
        price_per_day=invoice.price_per_day,
        total_amount=invoice.total_amount,
        status=invoice.status,
        issued_at=invoice.issued_at,
        stay=stay_data,
        main_guest=stay_data.main_guest,
        residents=residents,
    )


