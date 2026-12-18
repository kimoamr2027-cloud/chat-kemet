// 👁 التعرف على الوش والإيد وفصل الشخص عن الخلفية (MediaPipe — مفتوح المصدر Apache 2.0)
// الملفات على موقعنا في /mediapipe (مش بتتحمّل غير لما المضيف يشغّل مؤثر محتاجها)، وكل الشغل على الموبايل نفسه — مفيش صورة بتطلع برّه
const BASE = (import.meta.env.BASE_URL || '/') + 'mediapipe'
let fileset = null
const lib = () => import('@mediapipe/tasks-vision')
async function files() {
  if (fileset) return fileset
  const { FilesetResolver } = await lib()
  fileset = await FilesetResolver.forVisionTasks(BASE)
  return fileset
}
const once = {}
const load = (k, fn) => (once[k] ||= fn().catch((e) => { delete once[k]; throw e }))

const opts = (model, delegate) => ({ baseOptions: { modelAssetPath: `${BASE}/${model}`, delegate }, runningMode: 'VIDEO' })
// GPU الأول، ولو فشل CPU
async function create(Cls, model, extra) {
  const fs = await files()
  try { return await Cls.createFromOptions(fs, { ...opts(model, 'GPU'), ...extra }) } catch { return Cls.createFromOptions(fs, { ...opts(model, 'CPU'), ...extra }) }
}
export const getFace = () => load('face', async () => { const { FaceLandmarker } = await lib(); return create(FaceLandmarker, 'face_landmarker.task', { numFaces: 1, outputFaceBlendshapes: true }) })
export const getSegmenter = () => load('seg', async () => { const { ImageSegmenter } = await lib(); return create(ImageSegmenter, 'selfie_segmenter.tflite', { outputCategoryMask: false, outputConfidenceMasks: true }) })
export const getHands = () => load('hands', async () => { const { GestureRecognizer } = await lib(); return create(GestureRecognizer, 'gesture_recognizer.task', { numHands: 2 }) })

// نقط الوش المهمة (أرقام MediaPipe Face Mesh)
export const P = {
  eyeL: 468, eyeR: 473, // نني العين (iris)
  eyeLo: 33, eyeLi: 133, eyeRo: 263, eyeRi: 362,
  noseTip: 1, noseL: 129, noseR: 358,
  top: 10, chin: 152, jawL: 172, jawR: 397, cheekL: 234, cheekR: 454, cheekUpL: 50, cheekUpR: 280,
  mouthL: 61, mouthR: 291, lipTop: 13, lipBot: 14,
  browL: 105, browR: 334, foreL: 67, foreR: 297,
}
export const LIPS_OUT = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]
export const LIPS_IN = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]
export const EYE_L_UP = [33, 246, 161, 160, 159, 158, 157, 173, 133]
export const EYE_R_UP = [263, 466, 388, 387, 386, 385, 384, 398, 362]
export const EYE_L_LOW = [33, 7, 163, 144, 145, 153, 154, 155, 133]
export const EYE_R_LOW = [263, 249, 390, 373, 374, 380, 381, 382, 362]
export const BROW_L = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46]
export const BROW_R = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]
