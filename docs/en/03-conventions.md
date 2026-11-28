# Conventions

- React 19, strict TypeScript and Vite
- TanStack Query v5, Zustand, Axios and React Router 7
- One file per commit
- Conventional commits: `<type>(<scope>): <summary>`
- No `any` or non-null assertions
- JSDoc on exported functions and hooks
- Visible UI text in English
- Components never call Axios directly
- Services unwrap `ApiResponse<T>` and return `res.data.data`
