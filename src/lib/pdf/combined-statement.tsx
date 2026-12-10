/* eslint-disable jsx-a11y/alt-text -- React-PDF Image has no alt prop; the adjacent Rashid Press heading identifies the artwork. */
import { Document, Page, Text, View, Image, StyleSheet } from "@react-pdf/renderer";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";
import { getRashidPressLogoDataUri } from "@/lib/pdf/branding";

const styles = StyleSheet.create({
  page: { paddingTop: 34, paddingBottom: 38, paddingHorizontal: 42, fontSize: 9, fontFamily: "Helvetica", color: "#111827" },
  title: { fontSize: 18, fontWeight: "bold", textAlign: "center" },
  subtitle: { fontSize: 9, color: "#64748b", textAlign: "center", marginTop: 3, marginBottom: 18 },
  job: { marginBottom: 11 },
  jobTitle: { fontSize: 10, fontWeight: "bold", marginBottom: 4 },
  header: { flexDirection: "row", backgroundColor: "#e2e8f0", paddingVertical: 5, paddingHorizontal: 6, fontWeight: "bold" },
  row: { flexDirection: "row", paddingVertical: 3, paddingHorizontal: 6 },
  total: { flexDirection: "row", backgroundColor: "#f1f5f9", paddingVertical: 4, paddingHorizontal: 6, fontWeight: "bold" },
  description: { width: "48%" },
  calculation: { width: "28%", textAlign: "center" },
  amount: { width: "24%", textAlign: "right" },
  grand: { flexDirection: "row", justifyContent: "space-between", backgroundColor: "#dbe4ec", borderWidth: 1, borderColor: "#64748b", padding: 9, marginTop: 3, fontSize: 12, fontWeight: "bold" },
  footer: { position: "absolute", bottom: 20, left: 42, right: 42, textAlign: "center", color: "#64748b", fontSize: 8 },
  logo: { width: 170, height: 114, objectFit: "contain", alignSelf: "center", marginBottom: 7 },
});

export type CombinedStatementData = {
  statementNumber: string;
  statementDate: string;
  customerName: string;
  customerCompany?: string;
  brandName: string;
  businessName: string;
  businessPhone?: string;
  businessAddress?: string;
  bills: Array<{
    invoiceNumber: string;
    invoiceDate: string;
    title: string;
    subtotal: string;
    items: Array<{ description: string; quantity: string; rate: string; amount: string }>;
  }>;
};

export function CombinedStatementPdf({ data }: { data: CombinedStatementData }) {
  const total = data.bills.reduce((sum, bill) => sum + parseMoneyMinor(bill.subtotal), BigInt(0));
  return (
    <Document title={`${data.statementNumber}-${data.brandName}`}>
      <Page size="A4" style={styles.page}>
        <Image src={getRashidPressLogoDataUri()} style={styles.logo} />
        <Text style={styles.title}>{data.businessName === "Rashid Press" ? "RASHID PRESS" : data.businessName}</Text>
        <Text style={styles.subtitle}>CONSOLIDATED BILL STATEMENT</Text>
        {data.bills.map((bill, index) => (
          <View key={`${bill.invoiceNumber}-${index}`} style={styles.job}>
            <Text style={styles.jobTitle} minPresenceAhead={28}>{index + 1}. {bill.title}</Text>
            <View style={styles.header} wrap={false}>
              <Text style={styles.description}>Description</Text><Text style={styles.calculation}>Calculation</Text><Text style={styles.amount}>Amount</Text>
            </View>
            {bill.items.map((item, itemIndex) => (
              <View key={`${bill.invoiceNumber}-${itemIndex}`} style={styles.row} wrap={false}>
                <Text style={styles.description}>{item.description}</Text>
                <Text style={styles.calculation}>{item.quantity} × {item.rate}</Text>
                <Text style={styles.amount}>{formatPkr(parseMoneyMinor(item.amount))}</Text>
              </View>
            ))}
            <View style={styles.total} wrap={false}>
              <Text style={styles.description}>Bill Total</Text><Text style={styles.calculation}></Text>
              <Text style={styles.amount}>{formatPkr(parseMoneyMinor(bill.subtotal))}</Text>
            </View>
          </View>
        ))}
        <View style={styles.grand} wrap={false}><Text>GRAND TOTAL</Text><Text>{formatPkr(total)}</Text></View>
        <Text style={styles.footer}>Prepared from saved bills. Amounts are shown as written/calculated.  •  Developed by M&amp;D Technologies</Text>
      </Page>
    </Document>
  );
}
