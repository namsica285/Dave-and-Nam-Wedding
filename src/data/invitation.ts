// The online invitation: all of its words, and the spot reserved for one pre-wedding photo.
// Vietnamese wording follows the printed Vietnamese invitation; Nam reviews it before it goes live.
import { event } from './event';

/**
 * THE PRE-WEDDING PHOTO (one photo, optional).
 * Today this is empty, so the invitation shows no photo and no gap.
 * To add the photo later:
 *   1. Put the file in  public/invitation/  (for example  public/invitation/us.jpg ).
 *   2. Replace  null  below with the example. The page rebuilds around it, nothing else changes.
 *   Keep it landscape or square, about 1600 pixels wide, and under 400 KB. Text never goes on top of it.
 *
 * Example:
 *   export const invitationPhoto: InvitationPhoto = {
 *     src: '/invitation/us.jpg', width: 1600, height: 1067,
 *     alt: { en: 'Dave and Nam with their two golden retrievers', vi: 'Nam, Dave và hai chú chó golden retriever' },
 *     position: '50% 40%',   // which part stays in view when the photo is cropped on a phone
 *   };
 *
 * To preview the empty frame before the photo exists, add  ?slot  to the invitation address.
 */
export type InvitationPhoto = {
  src: string; width: number; height: number;
  alt: { en: string; vi: string };
  position?: string;
};
export const invitationPhoto: InvitationPhoto | null = null;

export const invitationText = {
  en: {
    title: 'You Are Invited',
    gateFor: 'An invitation for',
    gateGeneric: 'You are invited',
    open: 'Tap to open', skip: 'Skip',
    openLabel: 'Open the invitation',
    forLabel: 'For',
    together: 'Together with their families',
    names: 'Dave & Nam',
    invite: 'invite you to celebrate their wedding',
    date: event.date.en,
    lunar: '',
    venue: event.venue, place: event.place,
    follow: 'Dinner, dancing and desert skies to follow',
    rsvp: 'Reply to this invitation', rsvpBy: event.rsvpBy.en,
    calendar: 'Add to calendar',
    calendarNote: 'Times will follow. This saves the date.',
    more: 'Plan your trip',
    links: [['details', 'Details'], ['destination', 'Destination'], ['faq', 'FAQ'], ['gifts', 'Gifts']] as const,
    replay: 'Watch the opening again',
    photoSlot: 'Space for our photo',
  },
  vi: {
    title: 'Thiệp Mời',
    gateFor: 'Thiệp mời dành cho',
    gateGeneric: 'Trân trọng kính mời',
    open: 'Chạm để mở', skip: 'Bỏ qua',
    openLabel: 'Mở thiệp mời',
    forLabel: 'Kính gửi',
    together: 'Trân trọng báo tin lễ thành hôn của',
    names: 'Nam và Dave',
    invite: '',
    date: event.date.vi,
    // Lunar New Year 2028 falls on Jan 26, so Feb 18 is the 24th day of the first month, year Mậu Thân
    lunar: '(nhằm ngày 24 tháng Giêng năm Mậu Thân)',
    venue: event.venue, place: event.place,
    follow: 'Sự hiện diện của quý khách là niềm vinh hạnh cho gia đình chúng tôi',
    rsvp: 'Hồi âm thiệp mời', rsvpBy: event.rsvpBy.vi,
    calendar: 'Thêm vào lịch',
    calendarNote: 'Giờ giấc sẽ được thông báo sau. Lịch này chỉ lưu ngày.',
    more: 'Lên kế hoạch cho chuyến đi',
    links: [['details', 'Chi Tiết'], ['destination', 'Điểm Đến'], ['faq', 'Hỏi Đáp'], ['gifts', 'Mừng Cưới']] as const,
    replay: 'Xem lại lúc mở thiệp',
    photoSlot: 'Chỗ dành cho ảnh của chúng tôi',
  },
} as const;
