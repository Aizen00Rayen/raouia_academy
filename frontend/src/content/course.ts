// Facts about the flagship course, taken from Raouia's course page
// (academy.raouia.makeup, Nov 2026). Shown on the home page as a preview of
// the programme; the real lessons and videos come from the API.
import lesson01 from "@/assets/brand/lesson-01.jpg";
import lesson02 from "@/assets/brand/lesson-02.jpg";
import lesson03 from "@/assets/brand/lesson-03.jpg";
import lesson04 from "@/assets/brand/lesson-04.jpg";
import lesson05 from "@/assets/brand/lesson-05.jpg";
import lesson06 from "@/assets/brand/lesson-06.jpg";
import lesson07 from "@/assets/brand/lesson-07.jpg";
import lesson08 from "@/assets/brand/lesson-08.jpg";
import review1 from "@/assets/brand/reviews/review-1.jpg";
import review2 from "@/assets/brand/reviews/review-2.jpg";
import review3 from "@/assets/brand/reviews/review-3.jpg";
import review4 from "@/assets/brand/reviews/review-4.jpg";
import review5 from "@/assets/brand/reviews/review-5.jpg";
import review6 from "@/assets/brand/reviews/review-6.jpg";

export type Lang = "ar" | "fr";

export interface LessonPreview {
  number: number;
  duration: string; // h:mm:ss or mm:ss, as published
  image: string;
  title: Record<Lang, string>;
}

export const LESSONS: LessonPreview[] = [
  {
    number: 1, duration: "1:25:33", image: lesson01,
    title: {
      ar: "تجهيز البشرة، الحواجب، تطبيق الفونديشن على بشرة بيضاء، كونسيلر، كونتور، بلاشر والتثبيت",
      fr: "Préparation de la peau, sourcils, fond de teint sur peau claire, anticernes, contouring, blush et fixation",
    },
  },
  {
    number: 2, duration: "30:10", image: lesson02,
    title: {
      ar: "لوك سهل: إيلاينر، دمج العين، الرموش ورسم الشفاه",
      fr: "Un look simple : eye-liner, estompage, cils et contour des lèvres",
    },
  },
  {
    number: 3, duration: "28:08", image: lesson03,
    title: {
      ar: "رسم الحواجب بالواكس، تصحيح الهالات السوداء والتصبغات",
      fr: "Sourcils à la cire, correction des cernes et des taches pigmentaires",
    },
  },
  {
    number: 4, duration: "34:17", image: lesson04,
    title: {
      ar: "اختيار لون الفونديشن للبشرة الخمرية والمتوسطة، المائلة للذهبي أو البرونزي",
      fr: "Choisir le fond de teint des peaux mates et moyennes, aux sous-tons dorés ou bronze",
    },
  },
  {
    number: 5, duration: "55:09", image: lesson05,
    title: {
      ar: "الهاف كات كريس، الجفن، الجليتر وفتحة العين",
      fr: "Half cut crease, paupière, paillettes et ouverture du regard",
    },
  },
  {
    number: 6, duration: "59:24", image: lesson06,
    title: {
      ar: "الكات كريس المفتوح مع لمسة من أحمر الشفاه",
      fr: "Cut crease ouvert et touche de rouge à lèvres",
    },
  },
  {
    number: 7, duration: "57:57", image: lesson07,
    title: {
      ar: "الفونديشن المناسب للبشرة السمراء، أنواعها، وتغطية الهالات الداكنة",
      fr: "Le bon fond de teint pour les peaux foncées, leurs nuances et la couverture des cernes marqués",
    },
  },
  {
    number: 8, duration: "59:24", image: lesson08,
    title: {
      ar: "اللوك السموكي: دمج الكحل تحت العين، تكبير العين والفلتر الخاص بالسموكي",
      fr: "Le smoky : khôl estompé sous l'œil, regard agrandi et effet filtre",
    },
  },
];

/** Total running time of the 8 lessons, in minutes (about 6 h 50). */
export const TOTAL_MINUTES = Math.round(
  LESSONS.reduce((sum, l) => {
    const parts = l.duration.split(":").map(Number);
    const seconds = parts.reduce((acc, p) => acc * 60 + p, 0);
    return sum + seconds;
  }, 0) / 60,
);

/** Student messages Raouia shared publicly (stories and her course page). */
export const REVIEW_IMAGES = [review1, review2, review3, review4, review5, review6];
