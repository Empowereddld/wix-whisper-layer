import { Link } from "react-router-dom";

const BooksIntro = () => (
  <section className="pb-10 md:pb-14">
    <div className="max-w-[1100px] mx-auto px-6 md:px-10">
      <p className="text-[15px] md:text-[17px] text-foreground/80 leading-[1.8] max-w-[800px]">
        The Living Life with DLD series is a collection of children's books about Developmental Language Disorder (DLD). Through relatable stories about school, friendships, communication, self-advocacy, and everyday life, Dan, Daria, Ming, and Millen help children understand DLD and see themselves represented. The series was created by a speech-language pathologist and educator for families, teachers, and speech-language professionals.
      </p>
      <Link to="/translated-resources" className="mt-3 inline-block text-primary font-semibold underline hover:no-underline">
        Find books and posters in your language
      </Link>
    </div>
  </section>
);

export default BooksIntro;
