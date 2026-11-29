import { CourseModule } from "./api/course-modules";

export function filterModules(modules: CourseModule[], query: string) {
    if (!query) return modules;
    const lowerQuery = query.toLowerCase();

    return modules.filter((module) => {
        const matchModule = module.title.toLowerCase().includes(lowerQuery) || (module.description || "").toLowerCase().includes(lowerQuery);
        
        const matchContents = module.contents?.some((c: any) =>
            c.title.toLowerCase().includes(lowerQuery) || (c.content || "").toLowerCase().includes(lowerQuery)
        );

        return matchModule || matchContents;
    });
}