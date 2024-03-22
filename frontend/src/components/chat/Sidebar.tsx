// Sidebar.jsx
import { Link } from "react-router-dom";
const Sidebar = () => {
  return (
    <div className="w-64 h-screen bg-white shadow-md px-4">
      <div className="nav-item mt-2">
        <Link to={"/home"} className="nav-link">
          <svg
            viewBox="0 0 1024 1024"
            fill="currentColor"
            height="3em"
            width="3em">
            <path d="M904 160H120c-4.4 0-8 3.6-8 8v64c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-64c0-4.4-3.6-8-8-8zm0 624H120c-4.4 0-8 3.6-8 8v64c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-64c0-4.4-3.6-8-8-8zm0-312H120c-4.4 0-8 3.6-8 8v64c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-64c0-4.4-3.6-8-8-8z" />
          </svg>
        </Link>
      </div>
      <div className="py-4">
        <h2 className="text-xl font-semibold text-gray-900">My Chat App</h2>
      </div>
      <nav>
        <Link
          className="block py-2.5 px-4 rounded transition duration-200 hover:bg-gray-200"
          to="/settings">
          Settings
        </Link>
        {/* Add other links here */}
      </nav>
    </div>
  );
};

export default Sidebar;
