'use client';

import { useEffect, useState } from 'react';
import { IApiArticle, IApiHome, IApiResponse } from '@/api/client.api';
import { isApiResponse } from '@/utils/handleApiError.utils';
import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { Spinner } from '@/components/Spinner.components';
import axios, { isAxiosError } from 'axios';
import React from 'react';
import { cn } from '@/lib/utils';
import '@/index.css';
import LeftCard from '@/components/LeftCard.components';
import { DateDisplay } from '@/components/DateDisplay.components';
import TimeAgo from '@/components/TimeAgo.components';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faShareNodes,
  faZap,
  faLink,
  faCheck,
  faEnvelope,
  faCopy,
} from '@fortawesome/free-solid-svg-icons';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  faWhatsapp,
  faXTwitter,
  faFacebookF,
  faTelegram,
  faLinkedinIn,
} from '@fortawesome/free-brands-svg-icons';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { FeaturedMedia } from '@/components/FeaturedMedia.components';
import { ErrorAlert } from '@/components/ErrorAlert.components';
import { Separator } from '@/components/ui/separator';
import { Helmet } from 'react-helmet-async';
import { MDToHTMLConverter } from '@/utils/MDToHTML.utils';
import { ArticleCommentsSection } from '@/components/ArticleComments.components';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Feather,
  Users,
  Clock,
  BookOpen,
  Edit3,
  Globe,
  Eye,
  Loader2,
  Bookmark,
  Share2,
} from 'lucide-react';

const formatAvatarUrl = (url?: string | null): string => {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.replace(/\\/g, '/').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    if (typeof window !== 'undefined' && trimmed.includes('minio:9000')) {
      return trimmed.replace('minio:9000', `${window.location.hostname}:9000`);
    }
    return trimmed;
  }
  if (trimmed.startsWith('/')) return trimmed;
  return `/${trimmed}`;
};

const getInitials = (name?: string, firstName?: string, lastName?: string) => {
  if (firstName && lastName) {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  }
  if (name) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  return 'GM';
};

const getEstimatedReadTime = (content?: string | null) => {
  if (!content) return '2 min read';
  const text = content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const wordCount = text ? text.split(' ').length : 0;
  const minutes = Math.max(1, Math.ceil(wordCount / 180));
  return `${minutes} min read`;
};

interface ArticleProps {
  initialArticle?: IApiArticle | null;
  initialContentHtml?: string | null;
  slug?: string;
}

export const Article: React.FC<ArticleProps> = ({
  initialArticle,
  initialContentHtml,
  slug: propSlug,
}) => {
  const params = useParams<{ articleSlug: string }>();
  const articleSlug = propSlug || params?.articleSlug;
  const [content, setContent] = useState<string | null>(initialContentHtml || null);

  // Main Article Data Fetch
  const { data, isLoading, error } = useQuery<IApiResponse<IApiArticle>>({
    queryKey: ['articles', 'page', articleSlug],
    queryFn: async () => {
      const response = await axios.get<IApiResponse<IApiArticle>>(
        `/api/articles/page/${articleSlug}`
      );
      return response.data;
    },
    initialData: initialArticle
      ? { success: true, statusCode: 200, data: initialArticle }
      : undefined,
    staleTime: 1000 * 60 * 60,
  });

  // Home Data Fetch for Marquee
  const { data: homeData } = useQuery<IApiResponse<IApiHome>>({
    queryKey: ['home'],
    queryFn: async () => {
      const response = await axios.get<IApiResponse<IApiHome>>('/api/users/home');
      return response.data;
    },
  });

  const todayNews = homeData?.data?.todayPublished || [];
  const recentNews = homeData?.data?.articlePublished || homeData?.data?.mixedArticles || [];
  const marqueeData = todayNews.length > 0 ? todayNews : recentNews;

  useEffect(() => {
    const processContent = async () => {
      if (data && isApiResponse(data)) {
        try {
          const htmlContent = await MDToHTMLConverter(
            data.data.articleDetails.contentData
          );
          setContent(htmlContent);
        } catch (err) {
          console.error('Markdown processing error:', err);
        }
      }
    };
    processContent();
  }, [data]);

  if (isLoading) return <div className="flex h-screen items-center justify-center"><Spinner /></div>;

  if (error || !data) {
    const errorMessage = isAxiosError(error) ? error.response?.data?.message || error.message : 'An error occurred';
    return <div className="flex h-screen items-center justify-center py-4"><ErrorAlert message={errorMessage} /></div>;
  }

  const article = data.data.articleDetails;

  // Computed Author, Category, and Tags with guaranteed fallbacks (for AdSense & SEO)
  const displayAuthorName =
    (article.authorInfo?.name && article.authorInfo.name !== 'Invitations'
      ? article.authorInfo.name
      : article.authorName && article.authorName !== 'Invitations'
      ? article.authorName
      : 'ज्ञानमित्र ब्यूरो (Gyanmitra Bureau)');

  const displayCategoryName = article.categoryName || 'ताज़ा समाचार (Top News)';
  const displayCategorySlug = displayCategoryName.toLowerCase().replace(/\s+/g, '-');

  const displayTags: string[] =
    Array.isArray(article.tags) && article.tags.length > 0 && article.tags.some((t: string) => t && t.trim())
      ? article.tags.filter((t: string) => t && t.trim())
      : [displayCategoryName, 'ताज़ा ख़बर', 'ज्ञानमित्र न्यूज़', 'Hindi News'];

  // SEO Fallbacks
  const seoTitle = article.metaTitle || `${article.headline} - Gyanmitra`;
  const seoDescription = article.description || "Read the latest news and articles on Gyanmitra.";
  const articleSlugEncoded = encodeURIComponent(article.slug || '');
  const siteOrigin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://gyanmitranews.com';

  // Guaranteed specific article permalink
  const articleLink = `${siteOrigin}/articles/${articleSlugEncoded}`;
  const canonicalUrl =
    article.canonicalUrl &&
    article.canonicalUrl.startsWith('http') &&
    (article.canonicalUrl.includes('/articles/') || article.canonicalUrl.includes(article.slug))
      ? article.canonicalUrl
      : `https://gyanmitranews.com/articles/${articleSlugEncoded}`;

  const robotsSetting = article.robotsTag || "INDEX, FOLLOW";
  const shareUrl = articleLink;
  const shareText = `${article.headline}\n\n${articleLink}`;

  const sharePreviewImage = (() => {
    const raw =
      article.featuredMediaInfo?.fileType === 'video'
        ? article.featuredMediaInfo?.thumbnail || article.featuredMediaInfo?.url
        : article.featuredMediaInfo?.url;
    if (!raw) return '/assets/s.png';
    const normalized = raw.replace(/\\/g, '/').trim();
    if (normalized.startsWith('http://') || normalized.startsWith('https://')) {
      return normalized;
    }
    const uploadsMatch = normalized.match(/(?:^|\/)uploads\/(.+)$/i);
    if (uploadsMatch) {
      return `/uploads/${uploadsMatch[1]}`;
    }
    return normalized.startsWith('/') ? normalized : `/${normalized}`;
  })();

  const [copied, setCopied] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const handleCopyLink = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = shareUrl;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopied(true);
      toast.success('Link Copied to Clipboard!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Failed to copy link. Please copy URL manually.');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) {
      handleCopyLink();
      return;
    }

    setIsSharing(true);
    try {
      let fileToShare: File | null = null;
      if (sharePreviewImage && typeof fetch !== 'undefined') {
        try {
          const res = await fetch(sharePreviewImage, { mode: 'cors' });
          if (res.ok) {
            const blob = await res.blob();
            const mime = blob.type || 'image/jpeg';
            const ext = mime.split('/')[1] || 'jpg';
            const file = new File([blob], `gyanmitra-news.${ext}`, { type: mime });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
              fileToShare = file;
            }
          }
        } catch {
          // Ignore image fetch failure and proceed with standard share
        }
      }

      if (fileToShare) {
        await navigator.share({
          title: article.headline,
          text: `${article.headline}\n\n${shareUrl}`,
          url: shareUrl,
          files: [fileToShare],
        });
      } else {
        await navigator.share({
          title: article.headline,
          text: `${article.headline}\n\n${shareUrl}`,
          url: shareUrl,
        });
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        handleCopyLink();
      }
    } finally {
      setIsSharing(false);
    }
  };

  // --- READING PROGRESS & STICKY HEADER STATE ---
  type FontSizeScale = 'small' | 'normal' | 'large';
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showStickyHeader, setShowStickyHeader] = useState(false);
  const [fontSize, setFontSize] = useState<FontSizeScale>('normal');
  const [resumePrompt, setResumePrompt] = useState<{ show: boolean; progress: number } | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);

  // Load saved font size on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('gyanmitra_article_font_size');
      if (saved === 'small' || saved === 'normal' || saved === 'large') {
        setFontSize(saved as FontSizeScale);
      } else if (saved === 'xlarge') {
        setFontSize('large');
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  const changeFontSize = (size: FontSizeScale) => {
    setFontSize(size);
    try {
      localStorage.setItem('gyanmitra_article_font_size', size);
    } catch {
      // Ignore
    }
  };

  // Check and toggle bookmarks in localStorage
  useEffect(() => {
    if (!articleSlug) return;
    try {
      const saved = JSON.parse(localStorage.getItem('gyanmitra_bookmarks') || '[]');
      setIsBookmarked(saved.includes(articleSlug));
    } catch {
      // Ignore
    }
  }, [articleSlug]);

  const toggleBookmark = () => {
    if (!articleSlug) return;
    try {
      const saved: string[] = JSON.parse(localStorage.getItem('gyanmitra_bookmarks') || '[]');
      let updated: string[];
      if (saved.includes(articleSlug)) {
        updated = saved.filter((s) => s !== articleSlug);
        setIsBookmarked(false);
        toast.info('लेख बुकमार्क से हटाया गया (Removed from bookmarks)');
      } else {
        updated = [...saved, articleSlug];
        setIsBookmarked(true);
        toast.success('लेख बुकमार्क में सहेजा गया (Saved to bookmarks)');
      }
      localStorage.setItem('gyanmitra_bookmarks', JSON.stringify(updated));
    } catch {
      toast.error('Unable to update bookmarks');
    }
  };

  // Scroll listener for 60fps Progress Bar & Sticky Header
  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
          const currentScroll = window.scrollY;

          if (totalHeight > 0) {
            const progress = Math.min(100, Math.max(0, (currentScroll / totalHeight) * 100));
            setScrollProgress(progress);

            // Save reading progress if actively reading (between 15% and 92%)
            if (articleSlug && progress > 15 && progress < 92) {
              try {
                localStorage.setItem(
                  `read_prog_${articleSlug}`,
                  JSON.stringify({
                    progress,
                    scrollY: currentScroll,
                    updatedAt: Date.now(),
                  })
                );
              } catch {
                // Ignore localStorage errors
              }
            } else if (articleSlug && progress >= 95) {
              // Article finished
              try {
                localStorage.removeItem(`read_prog_${articleSlug}`);
              } catch {
                // Ignore
              }
            }
          }

          // Show sticky header after scrolling past 360px (headline area)
          setShowStickyHeader(currentScroll > 360);
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [articleSlug]);

  // Check for saved reading position to resume
  useEffect(() => {
    if (!articleSlug) return;
    try {
      const savedRaw = localStorage.getItem(`read_prog_${articleSlug}`);
      if (savedRaw) {
        const saved = JSON.parse(savedRaw);
        // Only show if saved within last 7 days and between 15% and 90%
        if (
          saved?.progress >= 15 &&
          saved?.progress <= 90 &&
          Date.now() - saved.updatedAt < 7 * 86400000
        ) {
          setResumePrompt({ show: true, progress: Math.round(saved.progress) });
        }
      }
    } catch {
      // Ignore
    }
  }, [articleSlug]);

  const handleResumeReading = () => {
    try {
      const savedRaw = localStorage.getItem(`read_prog_${articleSlug}`);
      if (savedRaw) {
        const saved = JSON.parse(savedRaw);
        if (saved?.scrollY) {
          window.scrollTo({ top: saved.scrollY, behavior: 'smooth' });
        }
      }
    } catch {
      // Ignore
    }
    setResumePrompt(null);
  };

  return (
    <main className="max-w-[1350px] mx-auto px-4 sm:px-6 pb-24 md:pb-12">
      <Helmet>
        {/* --- DYNAMIC SEO META TAGS --- */}
        <title>{seoTitle}</title>
        <meta name="description" content={seoDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <meta name="robots" content={robotsSetting} />
        
        {/* Open Graph (Social Sharing) */}
        <meta property="og:site_name" content="Gyanmitra" />
        <meta property="og:locale" content="hi_IN" />
        <meta property="og:title" content={seoTitle} />
        <meta property="og:description" content={seoDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:image" content={article.featuredMediaInfo.url} />
        <meta property="og:image:secure_url" content={article.featuredMediaInfo.url} />
        <meta property="og:image:alt" content={article.headline} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="author" content={displayAuthorName} />
        <meta property="article:author" content={displayAuthorName} />
        <meta property="article:section" content={displayCategoryName} />
        <meta property="article:tag" content={displayTags.join(', ')} />

        {/* Twitter Cards */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={seoTitle} />
        <meta name="twitter:description" content={seoDescription} />
        <meta name="twitter:image" content={article.featuredMediaInfo.url} />
        <meta name="publisher" content="Gyanmitra News" />

        {/* Keywords */}
        <meta name="keywords" content={displayTags.join(', ')} />
        <meta name="news_keywords" content={displayTags.join(', ')} />
      </Helmet>

      {/* 2.5px Coral-Orange Reading Progress Bar pinned at the very top of viewport */}
      <div 
        role="progressbar" 
        aria-valuenow={Math.round(scrollProgress)} 
        aria-valuemin={0} 
        aria-valuemax={100}
        aria-label="Article reading progress"
        className="fixed top-0 left-0 right-0 z-[70] h-[3px] bg-zinc-200/50 pointer-events-none"
      >
        <div 
          className="h-full bg-gradient-to-r from-[#e98571] via-orange-500 to-[#e98571] transition-[width] duration-150 ease-out shadow-[0_0_8px_rgba(233,133,113,0.6)]"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Slim Sticky Reading Header (Slides in after scrolling past headline) */}
      <div
        className={cn(
          "fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-b border-zinc-200 shadow-xs transition-transform duration-300 ease-in-out px-3 sm:px-6 md:px-8 h-12 flex items-center justify-between",
          showStickyHeader ? "translate-y-0" : "-translate-y-full pointer-events-none"
        )}
      >
        {/* Left: Branding, Category & Truncated Headline */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 mr-3">
          <Link to="/" className="shrink-0 flex items-center" title="Gyanmitra Home">
            <img
              src="/assets/gyanmitra.webp"
              alt="GyanMitra Logo"
              className="h-6 w-auto object-contain hidden sm:block"
            />
          </Link>
          <div className="h-4 w-px bg-zinc-200 hidden sm:block shrink-0" />
          <Badge 
            variant="outline" 
            className="hidden md:inline-flex text-[9px] font-bold text-[#e98571] border-[#e98571]/30 bg-[#e98571]/5 shrink-0 px-2 py-0 h-5"
          >
            {displayCategoryName}
          </Badge>
          <h2 className="text-xs sm:text-sm font-bold text-zinc-900 truncate leading-tight">
            {article.headline}
          </h2>
        </div>

        {/* Right: Reading Controls & 1-Tap Shares */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Scroll progress pill */}
          <span className="text-[10px] font-bold text-zinc-500 font-mono hidden sm:inline-block px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-200/60">
            {Math.round(scrollProgress)}%
          </span>

          {/* Font Size Toggle Pill */}
          <div className="flex items-center border border-zinc-200 rounded-md p-0.5 bg-zinc-50 text-[10px] font-bold">
            <button
              onClick={() => changeFontSize('small')}
              className={cn(
                "px-1.5 py-0.5 rounded transition-colors",
                fontSize === 'small' ? "bg-white text-zinc-900 shadow-xs font-black" : "text-zinc-500 hover:text-zinc-800"
              )}
              title="छोटा फ़ॉन्ट (16px)"
            >
              A-
            </button>
            <button
              onClick={() => changeFontSize('normal')}
              className={cn(
                "px-1.5 py-0.5 rounded transition-colors",
                fontSize === 'normal' ? "bg-white text-zinc-900 shadow-xs font-black" : "text-zinc-500 hover:text-zinc-800"
              )}
              title="सामान्य फ़ॉन्ट (18px)"
            >
              A
            </button>
            <button
              onClick={() => changeFontSize('large')}
              className={cn(
                "px-1.5 py-0.5 rounded transition-colors",
                fontSize === 'large' ? "bg-white text-zinc-900 shadow-xs font-black" : "text-zinc-500 hover:text-zinc-800"
              )}
              title="बड़ा फ़ॉन्ट (20px)"
            >
              A+
            </button>
          </div>

          {/* Bookmark Button */}
          <button
            onClick={toggleBookmark}
            className={cn(
              "h-8 w-8 rounded-md flex items-center justify-center transition-colors border",
              isBookmarked
                ? "bg-[#e98571]/10 border-[#e98571]/30 text-[#e98571]"
                : "bg-white border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
            )}
            title={isBookmarked ? "बुकमार्क हटाया (Bookmarked)" : "लेख सहेजें (Save Bookmark)"}
            aria-label="Bookmark article"
          >
            <Bookmark className={cn("h-3.5 w-3.5", isBookmarked && "fill-[#e98571]")} />
          </button>

          {/* 1-Tap WhatsApp Share */}
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Share on WhatsApp"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              "h-8 w-8 sm:w-auto sm:px-2.5 p-0 text-xs bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#128C7E] font-bold flex items-center gap-1.5 rounded-md border border-[#25D366]/20"
            )}
            title="WhatsApp पर शेयर करें"
          >
            <FontAwesomeIcon icon={faWhatsapp} className="h-3.5 w-3.5 text-[#25D366]" />
            <span className="hidden md:inline">Share</span>
          </a>

          {/* Copy Link Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopyLink}
            className="h-8 w-8 p-0 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-md border border-zinc-200 bg-white"
            title="Copy article link"
          >
            {copied ? (
              <FontAwesomeIcon icon={faCheck} className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <FontAwesomeIcon icon={faLink} className="h-3.5 w-3.5" />
            )}
          </Button>

          {/* Native OS Share Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleNativeShare}
            className="h-8 w-8 p-0 text-white bg-[#e98571] hover:bg-[#d87460] rounded-md shadow-xs"
            title="Share article"
            aria-label="Share article"
          >
            <FontAwesomeIcon icon={faShareNodes} className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Resume Reading Toast (shows if reader previously started this article) */}
      {resumePrompt?.show && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 bg-zinc-900/95 backdrop-blur-md text-white px-4 py-2.5 rounded-full shadow-2xl border border-zinc-700/80 flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-300">
          <span className="text-xs font-medium flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#e98571] animate-ping" />
            आपने {resumePrompt.progress}% तक पढ़ लिया था
          </span>
          <button
            onClick={handleResumeReading}
            className="bg-[#e98571] hover:bg-[#d87460] text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm active:scale-95 transition-all"
          >
            वहीं से पढ़ें →
          </button>
          <button
            onClick={() => setResumePrompt(null)}
            className="text-zinc-400 hover:text-white text-xs p-1"
            aria-label="Dismiss resume prompt"
          >
            ✕
          </button>
        </div>
      )}

      {/* --- DYNAMIC BREAKING BAR --- */}
      <div className="bg-[#e98571] text-white py-2 rounded-sm shadow-sm overflow-hidden my-4 relative">
        <div className="flex items-center">
          <div className="flex items-center gap-1 bg-black/10 px-4 py-1 shrink-0 z-10 border-r border-white/20">
            <FontAwesomeIcon icon={faZap} className="h-3 w-3 text-white animate-pulse" />
            <span className="font-black uppercase  text-[10px] tracking-widest">Breaking</span>
          </div>
          <div className="flex-1 overflow-hidden relative">
            <div className="animate-marquee-scroll gap-12">
              {marqueeData.length > 0 ? (
                marqueeData.map((news, idx) => (
                  <Link 
                    key={idx} 
                    to={`/articles/${news.slug}`} 
                    className="text-[11px] font-bold uppercase tracking-tight hover:text-black transition-colors"
                  >
                    <span className="opacity-50 mr-2">•</span>
                    {news.headline}
                  </Link>
                ))
              ) : (
                <span className="text-[11px] font-bold uppercase ">
                  Gyanmitra News: ताज़ा खबरों के लिए बने रहें...
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* --- MAIN CONTENT AREA --- */}
        <article className="lg:col-span-8 space-y-6 pt-4 min-w-0 max-w-full">
          <div className="space-y-4">
            {/* --- BREADCRUMBS & CATEGORY PILL --- */}
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-500">
              <Link to="/" className="hover:text-[#e98571] transition-colors font-bold flex items-center gap-1">
                होम (Home)
              </Link>
              <span className="text-zinc-300">/</span>
              <Link
                to={`/categories/${encodeURIComponent(displayCategorySlug)}`}
                className="hover:text-[#e98571] transition-colors font-bold text-[#e98571]"
              >
                {displayCategoryName}
              </Link>
            </nav>

            <div className="flex items-center gap-2">
              <Link to={`/categories/${encodeURIComponent(displayCategorySlug)}`}>
                <Badge className="bg-[#e98571] hover:bg-[#d87460] text-white rounded-none uppercase text-[10px] font-black tracking-widest px-3 py-1 border-none shadow-xs transition-all cursor-pointer">
                  {displayCategoryName}
                </Badge>
              </Link>
            </div>
            
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold leading-snug text-slate-900">
              {article.headline}
            </h1>
            
            {/* --- ARTICLE BYLINE & METADATA BAR --- */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-y border-zinc-200 py-3 gap-3 sm:gap-4">
              {/* Row 1 on mobile / Left group on desktop */}
              <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-6 w-full sm:w-auto">
                {/* --- WRITTEN BY (REPORTER / PRIMARY AUTHOR / CO-AUTHORS) --- */}
                {article.editorInfo ? (
                  <div className="flex items-center gap-2.5 min-w-0 flex-1 sm:flex-none">
                    <Avatar className="h-9 w-9 border border-zinc-200 shadow-xs ring-1 ring-black/5 shrink-0 overflow-hidden">
                      <AvatarImage
                        src={formatAvatarUrl(article.authorInfo?.avatar)}
                        alt={displayAuthorName}
                        className="object-cover h-full w-full"
                      />
                      <AvatarFallback className="bg-sky-50 text-sky-800 font-bold text-xs">
                        {getInitials(
                          displayAuthorName,
                          article.authorInfo?.firstName,
                          article.authorInfo?.lastName
                        )}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-[9px] font-black text-sky-600 uppercase tracking-wider flex items-center gap-1">
                          <Feather className="w-2.5 h-2.5" />
                          Written By
                        </span>
                      </div>
                      <span className="font-bold text-xs md:text-sm text-zinc-900 capitalize leading-tight truncate">
                        {displayAuthorName}
                        {article.coAuthors && article.coAuthors.length > 0 &&
                          `, ${article.coAuthors.map((c) => c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim()).join(', ')}`}
                      </span>
                    </div>
                  </div>
                ) : article.coAuthors && article.coAuthors.length > 0 ? (
                  <div className="flex items-center gap-2.5 min-w-0 flex-1 sm:flex-none">
                    <div className="flex -space-x-2 overflow-hidden shrink-0">
                      {article.coAuthors.map((c, idx) => {
                        const name = c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim();
                        return (
                          <Avatar
                            key={c._id || idx}
                            className="h-9 w-9 border-2 border-white ring-1 ring-black/10 shadow-xs inline-block overflow-hidden"
                          >
                            <AvatarImage src={formatAvatarUrl(c.avatar)} alt={name} className="object-cover h-full w-full" />
                            <AvatarFallback className="bg-sky-50 text-sky-800 font-bold text-[10px]">
                              {getInitials(c.name, c.firstName, c.lastName)}
                            </AvatarFallback>
                          </Avatar>
                        );
                      })}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-[9px] font-black text-sky-600 uppercase tracking-wider flex items-center gap-1">
                          <Feather className="w-2.5 h-2.5" />
                          Written By
                        </span>
                      </div>
                      <div className="flex items-center gap-1 truncate">
                        {article.coAuthors.map((c, idx) => {
                          const name = c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim();
                          return (
                            <span key={c._id || idx} className="font-bold text-xs md:text-sm text-zinc-800 capitalize leading-tight truncate">
                              {name}{idx < (article.coAuthors?.length ?? 0) - 1 ? ', ' : ''}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 min-w-0 flex-1 sm:flex-none">
                    <Avatar className="h-9 w-9 border border-zinc-200 shadow-xs ring-1 ring-black/5 shrink-0 overflow-hidden">
                      <AvatarImage
                        src={formatAvatarUrl(article.authorInfo?.avatar)}
                        alt={displayAuthorName}
                        className="object-cover h-full w-full"
                      />
                      <AvatarFallback className="bg-sky-50 text-sky-800 font-bold text-xs">
                        {getInitials(
                          displayAuthorName,
                          article.authorInfo?.firstName,
                          article.authorInfo?.lastName
                        )}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-[9px] font-black text-sky-600 uppercase tracking-wider flex items-center gap-1">
                          <Feather className="w-2.5 h-2.5" />
                          Written By
                        </span>
                      </div>
                      <span className="font-bold text-xs md:text-sm text-zinc-900 capitalize leading-tight truncate">
                        {displayAuthorName}
                      </span>
                    </div>
                  </div>
                )}

                {/* --- CATEGORY IN BYLINE (DESKTOP ONLY: ALREADY IN HEADER BADGE ON MOBILE) --- */}
                <Separator orientation="vertical" className="h-7 hidden sm:block bg-zinc-200" />
                <div className="hidden sm:flex flex-col justify-center">
                  <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1">
                    <BookOpen className="w-2.5 h-2.5" />
                    Category
                  </span>
                  <Link
                    to={`/categories/${encodeURIComponent(displayCategorySlug)}`}
                    className="font-bold text-xs text-[#e98571] hover:underline leading-tight"
                  >
                    {displayCategoryName}
                  </Link>
                </div>

                {/* --- EDITED BY (DESKTOP ONLY: DETAILED IN EDITORIAL CREDITS AT BOTTOM) --- */}
                {(article.editorInfo || (article.coAuthors && article.coAuthors.length > 0)) && (
                  <>
                    <Separator orientation="vertical" className="h-7 hidden sm:block bg-zinc-200" />
                    <div className="hidden sm:flex items-center gap-2.5">
                      <Avatar className="h-9 w-9 border border-zinc-200 shadow-xs ring-1 ring-black/5 shrink-0 overflow-hidden">
                        <AvatarImage
                          src={formatAvatarUrl(article.editorInfo?.avatar || article.authorInfo?.avatar)}
                          alt={article.editorInfo?.name || displayAuthorName}
                          className="object-cover h-full w-full"
                        />
                        <AvatarFallback className="bg-[#e98571]/10 text-[#d87460] font-bold text-xs">
                          {getInitials(
                            article.editorInfo?.name || displayAuthorName,
                            article.editorInfo?.firstName || article.authorInfo?.firstName,
                            article.editorInfo?.lastName || article.authorInfo?.lastName
                          )}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        <div className="flex items-center gap-1">
                          <span className="text-[9px] font-black text-[#e98571] uppercase tracking-wider flex items-center gap-1">
                            <Edit3 className="w-2.5 h-2.5" />
                            Edited By
                          </span>
                        </div>
                        <span className="font-bold text-xs md:text-sm text-zinc-900 capitalize leading-tight">
                          {article.editorInfo?.name || displayAuthorName}
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {/* --- TIMELINE & READ TIME (ROW 1 RIGHT ON MOBILE) --- */}
                <Separator orientation="vertical" className="h-7 hidden sm:block bg-zinc-200" />
                <div className="flex flex-col justify-center shrink-0 text-right sm:text-left">
                  <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1 justify-end sm:justify-start">
                    <Clock className="w-2.5 h-2.5" />
                    Timeline
                  </span>
                  <div className="flex items-center gap-1.5 text-zinc-500 font-bold text-[10px] sm:text-[11px] leading-tight justify-end sm:justify-start">
                    <DateDisplay date={new Date(article.publishedDate)} />
                    <span className="opacity-30">•</span>
                    <TimeAgo timestamp={new Date(article.publishedDate)} />
                    <span className="opacity-30 hidden md:inline">•</span>
                    <span className="text-zinc-600 font-semibold hidden md:inline">
                      {getEstimatedReadTime(article.contentData)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Row 2 on mobile / Right group on desktop */}
              <div className="flex items-center gap-2 shrink-0 sm:border-l sm:border-zinc-200 sm:pl-4 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-zinc-100 sm:border-none w-full sm:w-auto">
                {/* 1-Click Copy Article Link directly on byline */}
                <Button
                  variant={copied ? 'default' : 'outline'}
                  size="sm"
                  className={cn(
                    "flex-1 sm:flex-none justify-center rounded-none min-h-[44px] h-11 sm:h-9 sm:min-h-[36px] gap-1.5 px-3 text-xs font-bold transition-all shadow-xs",
                    copied
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                      : "border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 hover:border-zinc-300"
                  )}
                  onClick={handleCopyLink}
                  title="Copy this specific article's link"
                >
                  {copied ? (
                    <>
                      <FontAwesomeIcon icon={faCheck} className="h-3 w-3 text-white" />
                      <span>Copied Link!</span>
                    </>
                  ) : (
                    <>
                      <FontAwesomeIcon icon={faLink} className="h-3 w-3 text-[#e98571]" />
                      <span>Copy Link</span>
                    </>
                  )}
                </Button>

                {/* --- SHARE DIALOG BUTTON --- */}
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="default" className="flex-1 sm:flex-none justify-center rounded-none min-h-[44px] h-11 sm:h-9 sm:min-h-[36px] gap-2 px-4 bg-[#e98571] hover:bg-[#d87460] text-white transition-all text-xs font-black uppercase tracking-wider shrink-0 shadow-xs">
                      <FontAwesomeIcon icon={faShareNodes} className="h-3 w-3" /> Share
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="rounded-none sm:max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6">
                    <DialogHeader className="space-y-1">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-2 rounded-full bg-[#e98571] animate-pulse" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-[#e98571]">Gyanmitra News</span>
                      </div>
                      <DialogTitle className="text-xl font-bold tracking-tight text-zinc-900">Share this Article</DialogTitle>
                      <p className="text-xs text-zinc-500 font-medium">Spread verified journalism and updates with your network.</p>
                    </DialogHeader>

                    {/* --- LIVE ARTICLE SHARE PREVIEW CARD --- */}
                    <div className="mt-4 rounded-md border border-zinc-200/90 bg-gradient-to-b from-zinc-50 to-white p-3.5 shadow-xs transition-all">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-200/60">
                        <span className="text-[9px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                          <Eye className="w-3 h-3 text-[#e98571]" /> Social Preview Card
                        </span>
                        <Badge variant="outline" className="text-[9px] font-black uppercase tracking-widest border-[#e98571]/30 bg-[#e98571]/5 text-[#d87460] rounded-none py-0">
                          {article.categoryName || 'News'}
                        </Badge>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3.5 items-start">
                        {/* Thumbnail Preview */}
                        <div className="relative w-full sm:w-36 aspect-video sm:aspect-[4/3] rounded-sm overflow-hidden bg-zinc-200 shrink-0 border border-zinc-200/80 shadow-xs">
                          <img
                            src={sharePreviewImage}
                            alt={article.headline}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = '/assets/s.png';
                            }}
                          />
                          {article.featuredMediaInfo?.fileType === 'video' && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                              <span className="text-[9px] font-black text-white bg-black/60 px-1.5 py-0.5 rounded-none uppercase tracking-wider">Video</span>
                            </div>
                          )}
                        </div>

                        {/* Content Details */}
                        <div className="flex flex-col justify-between flex-1 min-w-0 space-y-1.5 w-full">
                          <h4 className="font-bold text-xs sm:text-sm text-zinc-900 leading-snug line-clamp-2">
                            {article.headline}
                          </h4>
                          {article.description && (
                            <p className="text-[11px] text-zinc-500 font-medium line-clamp-2 leading-relaxed">
                              {article.description}
                            </p>
                          )}
                          <div className="flex items-center gap-2 pt-1 text-[10px] font-bold text-zinc-400">
                            <span className="flex items-center gap-1 text-zinc-500">
                              <Globe className="w-2.5 h-2.5 text-[#e98571]" /> gyanmitranews.com
                            </span>
                            <span>•</span>
                            <span>{article.authorName || 'Gyanmitra News'}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* --- DIRECT PARTICULAR ARTICLE LINK BOX --- */}
                    <div className="rounded-md border border-zinc-200 bg-zinc-50/90 p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-700 flex items-center gap-1.5">
                          <FontAwesomeIcon icon={faLink} className="h-3 w-3 text-[#e98571]" /> Particular Article Link
                        </span>
                        <span className="text-[10px] text-zinc-400 font-semibold">1-click copy link</span>
                      </div>
                      <div className="flex gap-2 items-center">
                        <input
                          type="text"
                          readOnly
                          value={articleLink}
                          className="flex-1 bg-white border border-zinc-200 px-3 py-2 text-xs text-zinc-800 font-mono rounded-none focus:outline-none focus:border-[#e98571] select-all truncate shadow-xs"
                          onClick={(e) => (e.target as HTMLInputElement).select()}
                        />
                        <Button
                          variant="default"
                          aria-label="Copy article link to clipboard"
                          className={cn(
                            "rounded-none text-xs font-bold gap-1.5 shrink-0 h-9 px-3.5 transition-all shadow-xs",
                            copied
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                              : "bg-[#e98571] hover:bg-[#d87460] text-white"
                          )}
                          onClick={handleCopyLink}
                        >
                          {copied ? (
                            <>
                              <FontAwesomeIcon icon={faCheck} className="h-3.5 w-3.5" /> Copied!
                            </>
                          ) : (
                            <>
                              <FontAwesomeIcon icon={faCopy} className="h-3.5 w-3.5" /> Copy Link
                            </>
                          )}
                        </Button>
                      </div>
                      <p className="text-[10px] text-zinc-500 leading-tight">
                        Share this exact link so recipients land directly on this specific article.
                      </p>
                    </div>

                    {/* --- NATIVE DEVICE SHARE BUTTON --- */}
                    {typeof navigator !== 'undefined' && 'share' in navigator && (
                      <Button
                        variant="default"
                        aria-label="Share article via device apps"
                        className="w-full rounded-none h-10 gap-2 text-xs font-bold bg-zinc-900 hover:bg-black text-white shadow-xs transition-all active:scale-[0.99]"
                        onClick={handleNativeShare}
                        disabled={isSharing}
                      >
                        {isSharing ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Preparing Share Sheet...
                          </>
                        ) : (
                          <>
                            <FontAwesomeIcon icon={faShareNodes} className="h-3.5 w-3.5" />
                            Share via Apps (WhatsApp, Instagram, Messages...)
                          </>
                        )}
                      </Button>
                    )}

                    {/* --- SOCIAL CHANNELS GRID --- */}
                    <div className="space-y-2 pt-1">
                      <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Direct Social Channels</span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                          target="_blank"
                          aria-label="Share on WhatsApp"
                          className={cn(
                            buttonVariants({ variant: 'outline' }),
                            "rounded-none min-h-[44px] justify-start gap-2.5 text-xs bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#128C7E] border-[#25D366]/30 font-bold transition-all"
                          )}
                          rel="noopener noreferrer"
                        >
                          <FontAwesomeIcon icon={faWhatsapp} className="h-4 w-4 text-[#25D366]" /> WhatsApp
                        </a>
                        <a
                          href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(article.headline)}`}
                          target="_blank"
                          aria-label="Share on Telegram"
                          className={cn(
                            buttonVariants({ variant: 'outline' }),
                            "rounded-none min-h-[44px] justify-start gap-2.5 text-xs bg-[#229ED9]/10 hover:bg-[#229ED9]/20 text-[#1D84B5] border-[#229ED9]/30 font-bold transition-all"
                          )}
                          rel="noopener noreferrer"
                        >
                          <FontAwesomeIcon icon={faTelegram} className="h-4 w-4 text-[#229ED9]" /> Telegram
                        </a>
                        <a
                          href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(article.headline)}&url=${encodeURIComponent(shareUrl)}`}
                          target="_blank"
                          aria-label="Share on X (Twitter)"
                          className={cn(
                            buttonVariants({ variant: 'outline' }),
                            "rounded-none min-h-[44px] justify-start gap-2.5 text-xs bg-zinc-100 hover:bg-zinc-200 text-zinc-900 border-zinc-200 font-bold transition-all"
                          )}
                          rel="noopener noreferrer"
                        >
                          <FontAwesomeIcon icon={faXTwitter} className="h-3.5 w-3.5" /> X (Twitter)
                        </a>
                        <a
                          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                          target="_blank"
                          aria-label="Share on Facebook"
                          className={cn(
                            buttonVariants({ variant: 'outline' }),
                            "rounded-none min-h-[44px] justify-start gap-2.5 text-xs bg-[#1877F2]/10 hover:bg-[#1877F2]/20 text-[#1877F2] border-[#1877F2]/30 font-bold transition-all"
                          )}
                          rel="noopener noreferrer"
                        >
                          <FontAwesomeIcon icon={faFacebookF} className="h-3.5 w-3.5" /> Facebook
                        </a>
                        <a
                          href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                          target="_blank"
                          aria-label="Share on LinkedIn"
                          className={cn(
                            buttonVariants({ variant: 'outline' }),
                            "rounded-none min-h-[44px] justify-start gap-2.5 text-xs bg-[#0A66C2]/10 hover:bg-[#0A66C2]/20 text-[#0A66C2] border-[#0A66C2]/30 font-bold transition-all"
                          )}
                          rel="noopener noreferrer"
                        >
                          <FontAwesomeIcon icon={faLinkedinIn} className="h-3.5 w-3.5" /> LinkedIn
                        </a>
                        <a
                          href={`mailto:?subject=${encodeURIComponent(article.headline)}&body=${encodeURIComponent(shareText)}`}
                          aria-label="Share via Email"
                          className={cn(
                            buttonVariants({ variant: 'outline' }),
                            "rounded-none min-h-[44px] justify-start gap-2.5 text-xs bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200 font-bold transition-all"
                          )}
                        >
                          <FontAwesomeIcon icon={faEnvelope} className="h-3.5 w-3.5 text-[#e98571]" /> Email
                        </a>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>

            <FeaturedMedia
              fileType={article.featuredMediaInfo.fileType}
              url={article.featuredMediaInfo.url}
              name={article.headline}
              className="w-full rounded-sm shadow-sm overflow-hidden aspect-video object-cover"
              thumbnail={article.featuredMediaInfo.thumbnail}
              priority={true}
              width={1200}
              height={675}
            />
            {article.featuredMediaCaption && (
              <p className="text-xs text-zinc-500 italic text-center -mt-4">
                {article.featuredMediaCaption}
              </p>
            )}

            {/* --- DEVANAGARI FONT SIZING PILL BAR --- */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-50/90 border border-zinc-200/90 rounded-md px-3.5 py-2.5 my-4 shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#e98571]/15 text-[#e98571] text-xs font-black font-mono shadow-xs">
                  Aa
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-zinc-800 leading-tight">फ़ॉन्ट आकार (Text Size)</span>
                  <span className="text-[10px] text-zinc-500 font-medium">सुगम पठन हेतु आकार चुनें</span>
                </div>
              </div>
              <div className="inline-flex items-center bg-white border border-zinc-200 rounded-md p-0.5 shadow-2xs gap-1">
                <button
                  type="button"
                  onClick={() => changeFontSize('small')}
                  className={cn(
                    "px-3 py-1 rounded text-xs font-bold transition-all min-h-[32px] flex items-center gap-1",
                    fontSize === 'small'
                      ? "bg-[#e98571] text-white shadow-xs"
                      : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"
                  )}
                  title="छोटा फ़ॉन्ट (16px)"
                >
                  <span>छोटा</span>
                  <span className="opacity-75 text-[10px] font-mono">(16px)</span>
                </button>
                <button
                  type="button"
                  onClick={() => changeFontSize('normal')}
                  className={cn(
                    "px-3 py-1 rounded text-xs font-bold transition-all min-h-[32px] flex items-center gap-1",
                    fontSize === 'normal'
                      ? "bg-[#e98571] text-white shadow-xs"
                      : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"
                  )}
                  title="सामान्य फ़ॉन्ट (18px)"
                >
                  <span>सामान्य</span>
                  <span className="opacity-75 text-[10px] font-mono">(18px)</span>
                </button>
                <button
                  type="button"
                  onClick={() => changeFontSize('large')}
                  className={cn(
                    "px-3 py-1 rounded text-xs font-bold transition-all min-h-[32px] flex items-center gap-1",
                    fontSize === 'large'
                      ? "bg-[#e98571] text-white shadow-xs"
                      : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"
                  )}
                  title="बड़ा फ़ॉन्ट (20px)"
                >
                  <span>बड़ा</span>
                  <span className="opacity-75 text-[10px] font-mono">(20px)</span>
                </button>
              </div>
            </div>

            <p className="text-base sm:text-lg text-zinc-600 font-bold leading-[1.8] border-l-4 border-[#e98571] pl-4 sm:pl-6 py-2.5 bg-zinc-50/80 rounded-r-sm">
              {article.description}
            </p>
          </div>

          <div className={cn(
                 "prose prose-slate max-w-none pt-4 prose-headings:font-bold prose-strong:text-slate-900 min-w-0 max-w-full overflow-hidden break-words transition-all duration-200",
                 fontSize === 'small' && "prose-base prose-p:!text-[16px] prose-p:!leading-[1.8] prose-p:text-slate-700",
                 fontSize === 'normal' && "prose-lg prose-p:!text-[18px] prose-p:!leading-[1.85] prose-p:text-slate-800",
                 fontSize === 'large' && "prose-xl prose-p:!text-[20px] prose-p:!leading-[1.95] prose-p:text-slate-900"
               )} 
               dangerouslySetInnerHTML={{ __html: content || '' }} 
          />

          {/* --- EDITORIAL CREDITS & AUTHORSHIP SECTION --- */}
          <div className="my-8 rounded-sm border border-zinc-200 bg-zinc-50/70 p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-200">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#e98571]" />
                Editorial Credits & Authorship
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Written By Card (Reporter / Authors / Contributors) */}
              <div className="flex flex-col bg-white p-4 rounded-sm border border-zinc-200/80 shadow-xs space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-sky-50 text-sky-800 border-sky-200 text-[9px] font-black uppercase tracking-wider px-2 py-0 h-4 rounded-none">
                    Written By
                  </Badge>
                  <span className="text-[10px] text-zinc-400 font-medium">
                    Reporting & Writing
                  </span>
                </div>

                <div className="space-y-2.5">
                  {/* Primary Author / Reporter */}
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9 border border-zinc-200 shadow-xs shrink-0 overflow-hidden">
                      <AvatarImage
                        src={formatAvatarUrl(article.authorInfo?.avatar)}
                        alt={displayAuthorName}
                        className="object-cover h-full w-full"
                      />
                      <AvatarFallback className="bg-sky-50 text-sky-800 font-bold text-xs">
                        {getInitials(
                          displayAuthorName,
                          article.authorInfo?.firstName,
                          article.authorInfo?.lastName
                        )}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-xs text-zinc-800 capitalize truncate">
                        {displayAuthorName}
                      </span>
                      <span className="text-[10px] text-zinc-500 capitalize">
                        {article.authorInfo?.role || 'Reporter'}
                      </span>
                    </div>
                  </div>

                  {/* Co-Authors if any */}
                  {article.coAuthors && article.coAuthors.map((c, idx) => {
                    const name = c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim();
                    return (
                      <div key={c._id || idx} className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 border border-zinc-200 shadow-xs shrink-0 overflow-hidden">
                          <AvatarImage
                            src={formatAvatarUrl(c.avatar)}
                            alt={name}
                            className="object-cover h-full w-full"
                          />
                          <AvatarFallback className="bg-sky-50 text-sky-800 font-bold text-xs">
                            {getInitials(c.name, c.firstName, c.lastName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-xs text-zinc-800 capitalize truncate">
                            {name}
                          </span>
                          <span className="text-[10px] text-zinc-500 capitalize">
                            {c.role || 'Contributor'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Edited By Card (Admin / Reviewer / Editor) */}
              {(article.editorInfo || (article.coAuthors && article.coAuthors.length > 0)) ? (
                <div className="flex items-start gap-3.5 bg-white p-4 rounded-sm border border-zinc-200/80 shadow-xs">
                  <Avatar className="h-11 w-11 border border-zinc-200 shadow-sm shrink-0 overflow-hidden">
                    <AvatarImage
                      src={formatAvatarUrl(article.editorInfo?.avatar || article.authorInfo?.avatar)}
                      alt={article.editorInfo?.name || displayAuthorName}
                      className="object-cover h-full w-full"
                    />
                    <AvatarFallback className="bg-[#e98571]/10 text-[#d87460] font-bold text-sm">
                      {getInitials(
                        article.editorInfo?.name || displayAuthorName,
                        article.editorInfo?.firstName || article.authorInfo?.firstName,
                        article.editorInfo?.lastName || article.authorInfo?.lastName
                      )}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge className="bg-[#e98571] hover:bg-[#d87460] text-white text-[9px] font-black uppercase tracking-wider px-2 py-0 h-4 border-none rounded-none">
                        Edited By
                      </Badge>
                      <span className="text-[10px] text-zinc-500 font-medium capitalize truncate">
                        {article.editorInfo?.role || (article.editorInfo ? 'Admin' : article.authorInfo?.role || 'Editor')}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-zinc-900 capitalize truncate">
                      {article.editorInfo?.name || displayAuthorName}
                    </h4>
                    <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed line-clamp-3">
                      {article.editorInfo?.bio || 'Editorial reviewer responsible for review, formatting, verification, and publication oversight.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3.5 bg-white p-4 rounded-sm border border-zinc-200/80 shadow-xs">
                  <Avatar className="h-11 w-11 border border-zinc-200 shadow-sm shrink-0 overflow-hidden">
                    <AvatarImage
                      src={formatAvatarUrl(article.authorInfo?.avatar)}
                      alt={displayAuthorName}
                      className="object-cover h-full w-full"
                    />
                    <AvatarFallback className="bg-[#e98571]/10 text-[#d87460] font-bold text-sm">
                      {getInitials(
                        displayAuthorName,
                        article.authorInfo?.firstName,
                        article.authorInfo?.lastName
                      )}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge className="bg-emerald-600 text-white text-[9px] font-black uppercase tracking-wider px-2 py-0 h-4 border-none rounded-none">
                        Author & Publisher
                      </Badge>
                      {article.authorInfo?.role && (
                        <span className="text-[10px] text-zinc-500 font-medium capitalize truncate">
                          {article.authorInfo.role}
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-sm text-zinc-900 capitalize truncate">
                      {displayAuthorName}
                    </h4>
                    <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed line-clamp-3">
                      {article.authorInfo?.bio || 'Direct publication by author with full editorial responsibility.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-10 border-t border-zinc-100">
             <div className="flex flex-wrap gap-2 mb-12">
                <span className="text-[9px] font-black uppercase text-zinc-400 w-full mb-1 tracking-widest">Tagged Under</span>
                {displayTags.map((tag, index) => (
                  <Link
                    key={index}
                    to={`/search?q=${encodeURIComponent(tag)}`}
                    rel="nofollow"
                  >
                    <Badge variant="outline" className="rounded-none px-3.5 py-1.5 border-zinc-200 hover:border-[#e98571] hover:text-[#e98571] hover:bg-[#e98571]/5 transition-colors cursor-pointer text-[11px] font-bold">
                      #{tag}
                    </Badge>
                  </Link>
                ))}
             </div>

             <ArticleCommentsSection
                articleId={article._id}
                articleSlug={article.slug}
                comments={article.comments}
              />
          </div>
        </article>

        {/* --- SIDEBAR --- */}
        <aside className="lg:col-span-4 pt-4">
          <div className="sticky top-24 space-y-8">
            <div className="flex items-center gap-2 mb-6 border-b-2 border-slate-900 pb-1">
              <h2 className="text-xs font-bold uppercase tracking-widest text-slate-900">Recommended</h2>
            </div>
            
            <div className="space-y-6">
              {Array.isArray(data.data.recentArticles) &&
                data.data.recentArticles.slice(0, 6).map((item: any, index: number) => (
                  <div key={index} className="group border-b border-zinc-100 pb-5 last:border-0">
                    <LeftCard
                      title={item.headline}
                      mediaSrc={item.featuredMediaInfo.url}
                      fileType={item.featuredMediaInfo.fileType}
                      category={item.categoryName}
                      link={'/articles/' + item.slug}
                      thumbnail={item.featuredMediaInfo.thumbnail}
                      date={new Date(item.publishedDate)}
                      name={item.featuredMediaInfo.name}
                    />
                  </div>
                ))}
            </div>
          </div>
        </aside>
      </div>

      {/* --- TRENDING SECTION --- */}
      <section className="mt-20 w-full bg-zinc-900 rounded-sm p-8 md:p-12 mb-12">
        <div className="flex items-center justify-between mb-10">
           <h2 className="text-white text-2xl md:text-3xl font-bold uppercase tracking-wide">
            Trending <span className="text-[#e98571]">Now</span>
           </h2>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.isArray(data.data.trendingArticles) &&
            data.data.trendingArticles.slice(0, 4).map((item) => (
              <Link to={'/articles/' + item.slug} key={item._id} className="group relative aspect-[3/4] overflow-hidden rounded-sm bg-zinc-800">
                <FeaturedMedia
                  fileType={item.featuredMediaInfo.fileType}
                  url={item.featuredMediaInfo.url}
                  className="absolute inset-0 h-full w-full object-cover grayscale-[0.5] group-hover:grayscale-0 transition-all duration-700"
                  thumbnail={item.featuredMediaInfo.thumbnail}
                  name={item.featuredMediaInfo.name}
                  playable={false}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
                <div className="absolute bottom-0 p-5 space-y-2">
                  <Badge className="bg-[#e98571] text-[8px] font-black uppercase tracking-widest border-none rounded-none">{item.categoryName}</Badge>
                  <h3 className="text-white font-bold text-base leading-tight line-clamp-3 ">{item.headline}</h3>
                </div>
              </Link>
            ))}
        </div>
      </section>
    </main>
  );
};