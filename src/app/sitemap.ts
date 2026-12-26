import { adresseSite } from "@/lib/reglages";
export default function plan() { return ["/", "/inscription", "/connexion", "/retrait", "/conditions", "/confidentialite", "/mentions-legales"].map((p) => ({ url: adresseSite() + p })); }
