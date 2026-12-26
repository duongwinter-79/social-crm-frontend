type Copy = { en: string; vi: string };

/** The matching engine answers in English. Anything it adds later is shown as it is. */
const REASONS: [pattern: RegExp, copy: (found: RegExpExecArray) => Copy][] = [
  [/^Gender mismatch/, () => ({ en: "The gender does not match.", vi: "Giới tính không đúng yêu cầu của đơn." })],
  [/^Candidate's home province \((.*)\)/, ([, province]) => ({ en: `The order does not take people from ${province}.`, vi: `Đơn hàng không nhận ứng viên ở ${province}.` })],
  [/^Failed mandatory health/, () => ({ en: "The health requirement is not met.", vi: "Sức khỏe không đạt yêu cầu bắt buộc." })],
  [/^Order does not accept returnees/, () => ({ en: "The order does not take people who worked abroad before.", vi: "Đơn hàng không nhận người đã từng đi lao động nước ngoài." })],
  [/^Age deviates/, () => ({ en: "The age is more than 1 year outside the range.", vi: "Tuổi lệch hơn 1 năm so với yêu cầu." })],
  [/^Height is 2cm/, () => ({ en: "The height is 2 cm or more below the minimum.", vi: "Chiều cao thấp hơn yêu cầu từ 2 cm trở lên." })],
  [/both age and height/, () => ({ en: "Both age and height are slightly outside the range.", vi: "Cả tuổi và chiều cao đều lệch nhẹ so với yêu cầu." })],
  [/for age deviation/, () => ({ en: "The age is 1 year outside the range, without experience to make up for it.", vi: "Tuổi lệch 1 năm và chưa có kinh nghiệm để bù lại." })],
  [/^Height-flex denied|1cm height deficit/, () => ({ en: "The height is 1 cm below the minimum, without experience to make up for it.", vi: "Chiều cao thấp hơn yêu cầu 1 cm và chưa có kinh nghiệm để bù lại." })],
  [/tattoo/i, () => ({ en: "Visible or offensive tattoo.", vi: "Có hình xăm lộ hoặc phản cảm." })],
  [/^Blocked: Fake profile/, () => ({ en: "A false profile was recorded before.", vi: "Từng có hồ sơ không trung thực." })],
];

export function matchReason(reason: string): Copy {
  for (const [pattern, copy] of REASONS) {
    const found = pattern.exec(reason);
    if (found) return copy(found);
  }
  return { en: reason, vi: reason };
}
