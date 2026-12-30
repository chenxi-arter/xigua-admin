import { QueryRunner } from 'typeorm';
import { Config } from './config';
type Video = {
    id: number;
    episodeNumber: number;
    duration: number;
    isVertical: number;
    quality: string;
    cdn_url: string;
    origin_url: string;
    oss_url: string;
    subtitle_url: string | null;
};
export type Series = {
    id: number;
    regionName: string;
    yearName: string;
    statusName: string;
    title: string;
    description: string;
    coverUrl: string;
    categoryName: string;
    languageName: string;
    totalEpisodes: number;
    completed: number;
    tags: string[];
    videos: Video[];
};
export declare function loadSeries(db: QueryRunner, wanted: number[]): Promise<Series[]>;
export declare function http(value: string): boolean;
export declare function prepare(s: Series, key: string, r: Config['rules']): {
    category: string;
    drama: {
        content_type: number;
        trailer_episode_num: number;
        orientation: number;
        completion_status: number;
        remark: string;
        translations: {
            language: string;
            title: string;
            summary: string;
            cover_url: string;
            cover_title_url: string;
            is_displayed: number;
        }[];
        source_type: number;
        price_per_episode: number;
        trial_enabled: number;
        trial_episode_num: number;
        trial_duration_sec: number;
        is_vip_only: number;
    };
    episodes: {
        episode_no: number;
        source_type: number;
        status: number;
        common_video: {
            source_url: string;
            video_name: string;
            duration_sec: number;
        };
        subtitles: {
            language: string;
            subtitle_url: string;
            subtitle_name: string;
            format: string;
            subtitle_position: number;
            status: number;
        }[];
    }[];
    tags: string[];
    languageTag: string | undefined;
    defaultedType: boolean;
};
export type Prepared = ReturnType<typeof prepare>;
export {};
