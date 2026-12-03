import { LoadingOutlined } from "@ant-design/icons";
import { Spin } from "antd";

const FullScreenLoader = ({ text }) => (
  <div
    role="status"
    className="fixed inset-0 z-[2000] flex flex-col gap-4 justify-center items-center bg-white/90"
  >
    <Spin indicator={<LoadingOutlined style={{ fontSize: 48 }} spin />} />
    <p className="text-gray-600">{text}</p>
  </div>
);

export default FullScreenLoader;
