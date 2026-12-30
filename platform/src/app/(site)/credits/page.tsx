import type { Metadata } from "next";
import { Ext, PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Credits" };
export default function Page() { return <><PageHead eyebrow="Credits" title="Credits and licences" /><div className="prose">
  <h2>Career data</h2><p>This site includes information from the <Ext href="https://www.onetcenter.org/database.html">O*NET 31.1 Database</Ext> by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA). Used under the <Ext href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Ext> licence. O*NET® is a trademark of USDOL/ETA. Disovia has modified some of this information. USDOL/ETA has not approved, endorsed or tested these modifications.</p>
  <h2>Photographs</h2><p>Photographs are from <Ext href="https://stocksnap.io/license">StockSnap</Ext>, released under CC0. The people shown are models. They are not Disovia students or staff.</p>
  <h2>Video</h2><p>Video clips are from <Ext href="https://coverr.co/license">Coverr</Ext>, used under its free licence: <Ext href="https://coverr.co/videos/coverr-students-giggling-on-campus-7649">students on campus</Ext>, steel construction, medical gloves, and a student writing notes. The people shown are not Disovia students or staff.</p>
  <h2>Type and icons</h2><p>Marcellus and Figtree are used under the SIL Open Font Licence. Icons are from Lucide under the ISC licence.</p></div></>; }
