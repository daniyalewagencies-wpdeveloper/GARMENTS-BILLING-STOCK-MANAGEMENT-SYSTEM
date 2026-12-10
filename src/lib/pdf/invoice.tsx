/* eslint-disable jsx-a11y/alt-text -- React-PDF Image has no alt prop; the adjacent Rashid Press heading identifies the artwork. */
import { Document, Page, Text, View, Image, StyleSheet } from "@react-pdf/renderer";
import { formatPkr, formatPkrRate, parseMoneyMinor } from "@/lib/calculations/money";
import { getRashidPressLogoDataUri } from "@/lib/pdf/branding";

const styles=StyleSheet.create({
  page:{padding:36,fontSize:9,fontFamily:"Helvetica",color:"#111827"},
  header:{borderBottomWidth:1,borderColor:"#1e293b",paddingBottom:12,marginBottom:16},
  title:{fontSize:20,fontWeight:"bold",color:"#0f172a"},
  row:{flexDirection:"row"},
  col:{flexDirection:"column"},
  section:{marginBottom:12},
  tableHeader:{flexDirection:"row",backgroundColor:"#0f172a",color:"white",padding:6},
  tableRow:{flexDirection:"row",borderBottomWidth:1,borderColor:"#e2e8f0",padding:6},
  sr:{width:"7%"},desc:{width:"43%"},qty:{width:"12%",textAlign:"right"},unit:{width:"12%"},rate:{width:"12%",textAlign:"right"},amount:{width:"14%",textAlign:"right"},
  summary:{marginTop:12,marginLeft:"55%"},
  summaryRow:{flexDirection:"row",justifyContent:"space-between",paddingVertical:4},
  footer:{position:"absolute",bottom:28,left:36,right:36,borderTopWidth:1,borderColor:"#cbd5e1",paddingTop:8},
  amountWords:{marginTop:8,fontSize:8,color:"#475569"},
  logo:{width:150,height:100,objectFit:"contain",alignSelf:"center",marginBottom:8},
});

export type InvoicePdfData={invoiceNumber:string;amountInWords:string;invoiceDate:string;customerName:string;customerCompany?:string;customerPhone?:string;customerAddress?:string;brandName:string;reference?:string;notes?:string;terms?:string;subtotal:string;grandTotal:string;received:string;balance:string;items:Array<{name:string;quantity:string;unit:string;rate:string;amount:string}>;businessName:string;businessPhone?:string;businessEmail?:string;businessAddress?:string};

const money=(value:string)=>formatPkr(parseMoneyMinor(value));
const rateMoney=(value:string)=>formatPkrRate(value);

export function InvoicePdf({data}: {data:InvoicePdfData}) {
  return <Document title={`${data.invoiceNumber}-${data.brandName}`}>
    <Page size="A4" style={styles.page}>
      <View style={styles.header}>
        <Image src={getRashidPressLogoDataUri()} style={styles.logo} />
        <Text style={styles.title}>{data.businessName || "Garments Billing & Stock Management"}</Text>
        {data.businessPhone?<Text>{data.businessPhone}</Text>:null}
        {data.businessEmail?<Text>{data.businessEmail}</Text>:null}
        {data.businessAddress?<Text>{data.businessAddress}</Text>:null}
        <Text style={{fontSize:16,fontWeight:"bold",marginTop:8}}>INVOICE</Text>
      </View>
      <View style={styles.row}>{<View style={{width:"60%"}}><Text style={{fontWeight:"bold"}}>{data.customerName}</Text>{data.customerCompany?<Text>{data.customerCompany}</Text>:null}{data.customerPhone?<Text>{data.customerPhone}</Text>:null}{data.customerAddress?<Text>{data.customerAddress}</Text>:null}</View>}<View><Text>Invoice: {data.invoiceNumber}</Text><Text>Date: {data.invoiceDate}</Text><Text>Brand: {data.brandName}</Text>{data.reference?<Text>Reference: {data.reference}</Text>:null}</View></View>
      <View style={[styles.section,{marginTop:18}]}>
        <View style={styles.tableHeader}><Text style={styles.sr}>Sr.</Text><Text style={styles.desc}>Description</Text><Text style={styles.qty}>Qty</Text><Text style={styles.unit}>Unit</Text><Text style={styles.rate}>Rate</Text><Text style={styles.amount}>Amount</Text></View>
        {data.items.map((item,index)=><View key={`${index}-${item.name}`} style={styles.tableRow}><Text style={styles.sr}>{index+1}</Text><Text style={styles.desc}>{item.name}</Text><Text style={styles.qty}>{item.quantity}</Text><Text style={styles.unit}>{item.unit}</Text><Text style={styles.rate}>{rateMoney(item.rate)}</Text><Text style={styles.amount}>{money(item.amount)}</Text></View>)}
      </View>
      <View style={styles.summary}><View style={styles.summaryRow}><Text>Subtotal</Text><Text>{money(data.subtotal)}</Text></View><View style={styles.summaryRow}><Text>Grand Total</Text><Text>{money(data.grandTotal)}</Text></View><View style={styles.summaryRow}><Text>Amount Received</Text><Text>{money(data.received)}</Text></View><View style={styles.summaryRow}><Text>Remaining Balance</Text><Text>{money(data.balance)}</Text></View></View>
      <Text style={styles.amountWords}>Amount in words: {data.amountInWords}</Text>
      {data.notes?<View style={{marginTop:14}}><Text style={{fontWeight:"bold"}}>Notes</Text><Text>{data.notes}</Text></View>:null}
      {data.terms?<View style={{marginTop:10}}><Text style={{fontWeight:"bold"}}>Terms</Text><Text>{data.terms}</Text></View>:null}
      <View style={styles.footer}><View style={styles.row}><View style={{width:"50%"}}><Text>Authorized Signature</Text></View><View style={{width:"50%"}}><Text>Customer Signature</Text></View></View><Text style={{textAlign:"center",marginTop:8}}>Developed by M&amp;D Technologies</Text></View>
    </Page>
  </Document>;
}
