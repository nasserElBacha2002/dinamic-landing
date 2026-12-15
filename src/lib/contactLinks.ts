export const CONTACT_PHONE = '+54 11 4426 3813';
export const CONTACT_TEL = `tel:${CONTACT_PHONE.replaceAll(' ', '')}`;

const whatsappMessage = 'Hola, quiero consultar por un inventario físico';
export const CONTACT_WHATSAPP =
  `https://wa.me/${CONTACT_PHONE.replace(/\D/g, '')}?text=${encodeURIComponent(whatsappMessage)}`;
