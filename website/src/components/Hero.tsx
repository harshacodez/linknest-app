import { Download } from "lucide-react";

const Hero = () => {
  return (
    <section>
      <div className="relative py-12 bg-gray-900 sm:py-16 lg:py-20 xl:pt-32 xl:pb-44">
        <div className="absolute inset-0 hidden lg:block">
          <img
            className="object-cover object-right-bottom w-full h-full"
            src="/hero2.png"
            alt=""
          />
        </div>

        <div className="relative px-4 mx-auto sm:px-6 lg:px-8 max-w-7xl">
          <div className="max-w-xl mx-auto text-center lg:max-w-md xl:max-w-lg lg:text-left lg:mx-0">
            <h1 className="text-3xl font-bold text-white sm:text-4xl xl:text-5xl xl:leading-tight">
              Take control of your browsing experience with LinkNest
            </h1>
            <p className="mt-8 text-base font-normal leading-7 text-gray-400 lg:max-w-md xl:pr-0 lg:pr-16">
              Save links, Take screenshots. Organize your entire web experience
              with linknest.
            </p>{" "}
            <div className="flex items-center justify-center mt-8 space-x-5 xl:mt-16 lg:justify-start">
              <button
                className="
                            inline-flex
                            items-center
                            justify-center
                            px-3
                            py-3
                            text-base
                            font-bold
                            leading-7
                            text-gray-900
                            transition-all
                            duration-200
                            bg-white
                            border border-transparent
                            rounded-md
                            sm:px-6
                            focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-white
                            hover:bg-gray-200
                            cursor-pointer
                        "
                onClick={(e) => {
                  e.preventDefault();
                  window.open(
                    "https://chromewebstore.google.com/detail/joebdafipmohcfddibhfacmbilojpbjk?utm_source=item-share-cb",
                    "_blank"
                  );
                }}
              >
                Download for free <Download className="ml-3" size={16} />
              </button>
            </div>
            {/* Browser Compatibility Section */}
            <div className="flex flex-col items-center justify-center mt-12 lg:items-start">
              <p className="text-sm font-medium text-gray-300 mb-4">Works on</p>
              <div className="flex items-center space-x-6 sm:space-x-8">
                {/* Chrome */}
                <div className="flex flex-col items-center group">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 mb-2 transition-transform duration-200 group-hover:scale-110 flex items-center justify-center">
                    <img
                      src="/chrome.webp"
                      alt="Chrome Browser"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="text-xs text-gray-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    Chrome
                  </span>
                </div>

                {/* Edge */}
                <div className="flex flex-col items-center group">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 mb-2 transition-transform duration-200 group-hover:scale-110 flex items-center justify-center">
                    <img
                      src="/Microsoft_Edge_logo_(2019).svg.png"
                      alt="Edge Browser"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="text-xs text-gray-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    Edge
                  </span>
                </div>

                {/* Brave */}
                <div className="flex flex-col items-center group">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 mb-2 transition-transform duration-200 group-hover:scale-110 flex items-center justify-center">
                    <img
                      src="/Brave_logo.svg.png"
                      alt="Brave Browser"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="text-xs text-gray-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    Brave
                  </span>
                </div>

                {/* Opera */}
                <div className="flex flex-col items-center group">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 mb-2 transition-transform duration-200 group-hover:scale-110 flex items-center justify-center">
                    <img
                      src="/Opera_2015_icon.svg.png"
                      alt="Opera Browser"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="text-xs text-gray-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    Opera
                  </span>
                </div>

                {/* Plus text */}
                <div className="flex items-center">
                  <span className="text-gray-300 font-medium text-sm sm:text-base ml-2">
                    and others
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 lg:hidden">
          <img className="object-cover w-full h-full" src="/hero.png" alt="" />
        </div>
      </div>
    </section>
  );
};
export default Hero;
