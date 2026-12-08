import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 9, fontFamily: "Helvetica", color: "#111827" },
  header: { borderBottomWidth: 1, borderColor: "#1e293b", paddingBottom: 12, marginBottom: 16 },
  title: { fontSize: 20, fontWeight: "bold", color: "#0f172a" },
  row: { flexDirection: "row" },
  tableHeader: { flexDirection: "row", backgroundColor: "#0f172a", color: "white", padding: 6 },
  tableRow: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#e2e8f0", padding: 6 },
  number: { width: "8%" },
  invoice: { width: "28%" },
  date: { width: "18%" },
  customer: { width: "24%" },
  amount: { width: "22%", textAlign: "right" },
  summary: { marginTop: 14, marginLeft: "55%", width: "45%" },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderColor: "#1e293b", paddingTop: 8 },
  footer: { position: "absolute", bottom: 28, left: 36, right: 36, textAlign: "center", borderTopWidth: 1, borderColor: "#cbd5e1", paddingTop: 8 },
});

export type CombinedStatementData = {
  statementNumber: string;
  statementDate: string;
  customerName: string;
  customerCompany?: string;
  brandName: string;
  notes?: string;
  businessName: string;
  businessPhone?: string;
  businessAddress?: string;
  bills: Array<{
    invoiceNumber: string;
    invoiceDate: string;
    subtotal: string;
  }>;
};

export function CombinedStatementPdf({ data }: { data: CombinedStatementData }) {
  const individualTotal = data.bills.reduce(
    (sum, bill) => sum + parseMoneyMinor(bill.subtotal),
    BigInt(0),
  );
  return (
    <Document title={`${data.statementNumber}-${data.brandName}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>{data.businessName}</Text>
          {data.businessPhone ? <Text>{data.businessPhone}</Text> : null}
          {data.businessAddress ? <Text>{data.businessAddress}</Text> : null}
          <Text style={{ fontSize: 16, fontWeight: "bold", marginTop: 8 }}>COMBINED BILL STATEMENT</Text>
        </View>
        <View style={styles.row}>
          <View style={{ width: "60%" }}>
            <Text style={{ fontWeight: "bold" }}>{data.customerName}</Text>
            {data.customerCompany ? <Text>{data.customerCompany}</Text> : null}
          </View>
          <View>
            <Text>Statement: {data.statementNumber}</Text>
            <Text>Date: {data.statementDate}</Text>
            <Text>Brand: {data.brandName}</Text>
          </View>
        </View>
        <View style={{ marginTop: 18 }}>
          <View style={styles.tableHeader}>
            <Text style={styles.number}>#</Text>
            <Text style={styles.invoice}>Bill / Invoice</Text>
            <Text style={styles.date}>Date</Text>
            <Text style={styles.customer}>Customer</Text>
            <Text style={styles.amount}>Subtotal</Text>
          </View>
          {data.bills.map((bill, index) => (
            <View key={`${bill.invoiceNumber}-${index}`} style={styles.tableRow}>
              <Text style={styles.number}>{index + 1}</Text>
              <Text style={styles.invoice}>{bill.invoiceNumber}</Text>
              <Text style={styles.date}>{bill.invoiceDate}</Text>
              <Text style={styles.customer}>{data.customerName}</Text>
              <Text style={styles.amount}>{formatPkr(parseMoneyMinor(bill.subtotal))}</Text>
            </View>
          ))}
        </View>
        <View style={styles.summary}>
          <View style={styles.summaryRow}>
            <Text style={{ fontWeight: "bold" }}>Overall Grand Total</Text>
            <Text style={{ fontWeight: "bold" }}>{formatPkr(individualTotal)}</Text>
          </View>
        </View>
        {data.notes ? <Text style={{ marginTop: 14 }}>Notes: {data.notes}</Text> : null}
        <View style={styles.footer}>
          <Text>Developed by M&amp;D Technologies</Text>
        </View>
      </Page>
    </Document>
  );
}
