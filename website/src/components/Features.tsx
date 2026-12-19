import { ReactNode, useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

export default function Features() {
  return (
    <div className="bg-white">
      <TextParallaxContent
        imgUrl="/links.png"
        subheading="Save your Links and screenshots"
        heading="Organize."
      >
        <OrganizeContent />
      </TextParallaxContent>

      <TextParallaxContent
        imgUrl="/smart.png"
        subheading="Automatically categorizes the links"
        heading="Auto categorize🤖."
      >
        <AutoCategorizeContent />
      </TextParallaxContent>

      <TextParallaxContent
        imgUrl="/themes.png"
        subheading="20+ carefully designed themes + custom themes"
        heading="♾️ customization."
      >
        <CustomizationContent />
      </TextParallaxContent>
      <TextParallaxContent
        imgUrl="/share.png"
        subheading="Share your collections with your friends"
        heading="Share."
      >
        <ShareContent />
      </TextParallaxContent>
    </div>
  );
}

const IMG_PADDING = 12;

const TextParallaxContent = ({
  imgUrl,
  subheading,
  heading,
  children,
}: {
  imgUrl: string;
  subheading: string;
  heading: string;
  children: ReactNode;
}) => {
  return (
    <div
      style={{
        paddingLeft: IMG_PADDING,
        paddingRight: IMG_PADDING,
      }}
    >
      <div className="relative h-[150vh]">
        <StickyImage imgUrl={imgUrl} />
        <OverlayCopy heading={heading} subheading={subheading} />
      </div>
      {children}
    </div>
  );
};

const StickyImage = ({ imgUrl }: { imgUrl: string }) => {
  const targetRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ["end end", "end start"],
  });

  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.85]);
  const opacity = useTransform(scrollYProgress, [0, 1], [1, 0]);

  return (
    <motion.div
      style={{
        backgroundImage: `url(${imgUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        height: `calc(100vh - ${IMG_PADDING * 2}px)`,
        top: IMG_PADDING,
        scale,
      }}
      ref={targetRef}
      className="sticky z-0 overflow-hidden rounded-3xl"
    >
      <motion.div
        className="absolute inset-0 bg-neutral-950/70"
        style={{
          opacity,
        }}
      />
    </motion.div>
  );
};

const OverlayCopy = ({
  subheading,
  heading,
}: {
  subheading: string;
  heading: string;
}) => {
  const targetRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ["start end", "end start"],
  });

  const y = useTransform(scrollYProgress, [0, 1], [250, -250]);
  const opacity = useTransform(scrollYProgress, [0.25, 0.5, 0.75], [0, 1, 0]);

  return (
    <motion.div
      style={{
        y,
        opacity,
      }}
      ref={targetRef}
      className="absolute left-0 top-0 flex h-screen w-full flex-col items-center justify-center text-white"
    >
      <p className="mb-2 text-center text-xl md:mb-4 md:text-3xl">
        {subheading}
      </p>
      <p className="text-center text-4xl font-bold md:text-7xl">{heading}</p>
    </motion.div>
  );
};

const OrganizeContent = () => (
  <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-4 pb-24 pt-12 md:grid-cols-12">
    <h2 className="col-span-1 text-3xl font-bold text-black md:col-span-4">
      Smart Link & Screenshot Management
    </h2>
    <div className="col-span-1 md:col-span-8">
      <p className="mb-4 text-xl text-neutral-600 md:text-2xl">
        Save links from Twitter, Instagram, YouTube, and Reddit with one click.
        Our Chrome extension automatically detects content across popular
        platforms.
      </p>
      <p className="mb-8 text-xl text-neutral-600 md:text-2xl">
        Capture perfect screenshots with area selection, create unlimited
        collections with custom icons, and use keyboard shortcuts for
        lightning-fast organization.
      </p>
    </div>
  </div>
);

const AutoCategorizeContent = () => (
  <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-4 pb-24 pt-12 md:grid-cols-12">
    <h2 className="col-span-1 text-3xl font-bold text-black md:col-span-4">
      Smart Categorization
    </h2>
    <div className="col-span-1 md:col-span-8">
      <p className="mb-4 text-xl text-neutral-600 md:text-2xl">
        Never manually sort links again. Set up domain filters and watch as new
        links automatically land in the right collections.
      </p>
      <p className="mb-8 text-xl text-neutral-600 md:text-2xl">
        Create smart collections that capture content from specific websites.
        Focus on discovering while LinkNest handles the organization.
      </p>
    </div>
  </div>
);

const CustomizationContent = () => (
  <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-4 pb-24 pt-12 md:grid-cols-12">
    <h2 className="col-span-1 text-3xl font-bold text-black md:col-span-4">
      Endless Visual Personalization
    </h2>
    <div className="col-span-1 md:col-span-8">
      <p className="mb-4 text-xl text-neutral-600 md:text-2xl">
        Choose from 20+ professionally designed themes or create your own with
        our advanced color harmony engine.
      </p>
      <p className="mb-8 text-xl text-neutral-600 md:text-2xl">
        Customize collection icons, personalize hotkeys, and fine-tune every
        color to match your style perfectly.
      </p>
    </div>
  </div>
);

const ShareContent = () => (
  <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-4 pb-24 pt-12 md:grid-cols-12">
    <h2 className="col-span-1 text-3xl font-bold text-black md:col-span-4">
      Collaborative Link Sharing
    </h2>
    <div className="col-span-1 md:col-span-8">
      <p className="mb-4 text-xl text-neutral-600 md:text-2xl">
        Share curated collections with teammates or the community. Create
        resource libraries and research collections that others can access
        instantly.
      </p>
      <p className="mb-8 text-xl text-neutral-600 md:text-2xl">
        Control permissions precisely - keep collections private, share with
        specific people, or make them publicly discoverable.
      </p>
    </div>
  </div>
);
