import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import Slider from 'react-slick';
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import { HomeBannerSkeleton } from '../WebsiteSkeleton';

// Custom Arrow Components for Slick
const NextArrow = ({ onClick }) => (
    <button onClick={onClick} className="absolute bottom-12 right-12 md:right-24 z-20 w-12 h-12 flex items-center justify-center border border-white/20 bg-white/10 text-white hover:bg-blue-600 hover:border-blue-600 transition-all backdrop-blur-md rounded-full group cursor-pointer">
        <ChevronRight size={24} className="group-hover:translate-x-0.5 transition-transform" />
    </button>
);

const PrevArrow = ({ onClick }) => (
    <button onClick={onClick} className="absolute bottom-12 right-28 md:right-40 z-20 w-12 h-12 flex items-center justify-center border border-white/20 bg-white/10 text-white hover:bg-blue-600 hover:border-blue-600 transition-all backdrop-blur-md rounded-full group cursor-pointer">
        <ChevronLeft size={24} className="group-hover:-translate-x-0.5 transition-transform" />
    </button>
);

export default function HomeBanner({ banners, loading }) {
    const sliderRef = useRef(null);

    const settings = {
        dots: false,
        infinite: true,
        speed: 1000,
        slidesToShow: 1,
        slidesToScroll: 1,
        autoplay: true,
        autoplaySpeed: 5000,
        fade: true,
        nextArrow: <NextArrow />,
        prevArrow: <PrevArrow />
    };

    if (loading) return <HomeBannerSkeleton />;
    if (!banners || banners.length === 0) return null;

    return (
        <section className="relative h-[50vw] min-h-[400px] max-h-[100vh] overflow-hidden bg-white group">
            <Slider ref={sliderRef} {...settings} className="h-full">
                {banners.map((banner) => (
                    <div key={banner.id} className="relative h-[50vw] min-h-[400px] max-h-[100vh]">
                        {/* Image Layer */}
                        <div className="absolute inset-0">
                            <img
                                src={banner.image}
                                alt={banner.title}
                                className="w-full h-full object-cover"
                            />
                            {/* Overlays */}
                            <div className="absolute inset-0 bg-gradient-to-r from-blue-900/90 via-emerald-800/80 to-transparent mix-blend-multiply" />
                            <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent opacity-20" />
                            <div className="absolute inset-0" style={{ backgroundImage: `linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.1) 1px, transparent 1px)`, backgroundSize: '80px 80px', maskImage: 'linear-gradient(to right, black, transparent)' }} />
                        </div>

                        {/* Content Layer */}
                        <div className="absolute inset-0 flex items-center">
                            <div className="max-w-[1440px] mx-auto px-4 md:px-8 w-full">
                                <div className="max-w-3xl pl-4 md:pl-0">
                                    <div className="flex items-center gap-3 mb-6 animate-[fadeInDown_1s_ease-out]">
                                        <span className="px-4 py-1.5 text-xs md:text-sm font-bold tracking-widest text-blue-300 bg-blue-900/40 border border-blue-400/30 rounded-full uppercase backdrop-blur-sm">Technology & Ecology</span>
                                    </div>
                                    <h2 className="text-4xl md:text-6xl lg:text-7xl font-black text-white mb-6 leading-tight tracking-tight drop-shadow-lg">
                                        <span className="block mb-2">{banner.title}</span>
                                    </h2>
                                    <p className="text-lg md:text-2xl text-blue-50 font-light mb-10 tracking-wide max-w-2xl leading-relaxed text-shadow-sm">{banner.subtitle}</p>
                                    <div className="flex flex-col sm:flex-row gap-4">
                                        <Link to="/website/testing" className="group relative inline-flex items-center justify-center gap-3 px-8 py-4 bg-blue-600 text-white rounded-lg hover:bg-blue-500 transition-all shadow-lg shadow-blue-900/20 hover:shadow-blue-500/30 hover:-translate-y-1">
                                            <span className="font-bold tracking-wider">了解更多</span>
                                            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </Slider>
        </section>
    );
}
