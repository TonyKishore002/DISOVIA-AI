import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Terms and review rules" };
export default function Page() { return <><PageHead eyebrow="Terms" title="Using Disovia" /><div className="prose">
  <h2>What Disovia is</h2><p>Disovia gives guidance and information. It is not an official admission or examination body, and it does not take money for college places. Suggestions are a starting point for a conversation with your family, teachers and the institutions themselves.</p>
  <h2>Facts can change</h2><p>We show the date and source for key facts. Please confirm fees, dates and rules on the official website before you apply or pay.</p>
  <h2>Eligibility and chances</h2><p>We can compare your marks with published minimum rules. That tells you whether you may apply. It does not tell you whether you will get a seat.</p>
  <h2>Review rules</h2><ul><li>Write only about a college you have studied at.</li><li>One review for each college.</li><li>Do not name staff or students, or share private information.</li><li>No abuse, advertising or paid reviews.</li><li>Every review is read by a person before it is published. Reported reviews are checked again.</li></ul>
  <h2>Fair use</h2><p>Do not try to break into the website, copy other people’s information or overload the service. Accounts that do this may be suspended.</p></div></>; }
